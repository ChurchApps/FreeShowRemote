import type { MdnsService } from '../../modules/mdns';
import { ErrorLogger } from './ErrorLogger';
import { configService } from '../config/AppConfig';

const SERVICE_TYPE_MAPPINGS = {
  API: { capability: 'api', portKey: 'api', isApi: true },
  REMOTE: { capability: 'remoteshow', portKey: 'remote', isApi: false },
  STAGE: { capability: 'stageshow', portKey: 'stage', isApi: false },
  CONTROLLER: { capability: 'controlshow', portKey: 'control', isApi: false },
  OUTPUT_STREAM: { capability: 'outputshow', portKey: 'output', isApi: false },
  OUTPUT: { capability: 'outputshow', portKey: 'output', isApi: false },
} as const;

export interface DiscoveredFreeShowInstance {
  name: string;
  host: string;
  port: number;
  ip: string;
  ips: string[];
  ports: {
    api?: number;
    remote?: number;
    stage?: number;
    control?: number;
    output?: number;
  };
  capabilities: string[];
  apiEnabled: boolean;
  /** Optional platform hints broadcast in the Bonjour TXT record */
  meta?: {
    platform?: string;
    device?: string;
  };
}

export type DiscoveryEventCallback = (instances: DiscoveredFreeShowInstance[]) => void;
export type ErrorEventCallback = (error: string) => void;

// Internal interface for pending service aggregation
interface PendingService {
  name: string;
  host: string;
  port: number;
  ips: string[];
  capability: string;
  portKey: string;
  isApi: boolean;
  computerName: string;
  meta?: {
    platform?: string;
    device?: string;
  };
}

function parseServiceCapability(serviceName: string): { 
  capability: string; 
  portKey: string; 
  isApi: boolean;
} {
  const name = serviceName?.toUpperCase() || '';

  for (const key of Object.keys(SERVICE_TYPE_MAPPINGS) as (keyof typeof SERVICE_TYPE_MAPPINGS)[]) {
    if (name.includes(key)) {
      return SERVICE_TYPE_MAPPINGS[key];
    }
  }

  return { 
    capability: `unknown:${name}`, 
    portKey: 'unknown', 
    isApi: false 
  };
}

function cleanHostname(raw?: string): string {
  return String(raw || '').replace(/\.local\.?$/i, '').trim();
}

class AutoDiscoveryService {
  private browse: ((type: string, timeoutMs: number) => Promise<MdnsService[]>) | null = null;
  private scanId = 0;
  private discoveredServices: Map<string, DiscoveredFreeShowInstance> = new Map();
  private pendingServices: Map<string, PendingService[]> = new Map();
  private isScanning = false;
  private scanTimeout: ReturnType<typeof setTimeout> | null = null;
  private updateThrottleTimeout: ReturnType<typeof setTimeout> | null = null;
  private pendingUpdate = false;
  
  private listeners: {
    onServicesUpdated: DiscoveryEventCallback[];
    onError: ErrorEventCallback[];
  } = {
    onServicesUpdated: [],
    onError: [],
  };

  private loadError: string | null = null;

  constructor() {
    this.loadBrowse();
  }

  /** Loads the native mDNS module. Retried on demand, so one early failure doesn't disable search for the whole session. */
  private loadBrowse() {
    if (this.browse) return this.browse;
    try {
      this.browse = require('../../modules/mdns').browse;
      this.loadError = null;
    } catch (error) {
      this.loadError = error instanceof Error ? error.message : String(error);
      ErrorLogger.error(
        'AutoDiscovery: native mDNS module failed to load',
        'AutoDiscoveryService',
        error instanceof Error ? error : new Error(this.loadError)
      );
    }
    return this.browse;
  }

  /** Why search is unavailable, when it is. A build problem, not a network one. */
  getUnavailableReason(): string | null {
    return this.browse ? null : this.loadError;
  }

  private aggregateServicesForIP(ip: string): void {
    const services = this.pendingServices.get(ip) || [];
    if (services.length === 0) return;
    
    const config = configService.getNetworkConfig();
    const ports: Record<string, number> = {};
    const capabilities: string[] = [];
    let displayName = "";
    let allIps: string[] = [];
    let host = '';
    let meta: { platform?: string; device?: string } | undefined;

    services.forEach((service: PendingService) => {
      if (service.portKey && service.port) {
        ports[service.portKey] = service.port;
      }
      
      if (service.capability && !capabilities.includes(service.capability)) {
        capabilities.push(service.capability);
      }

      if (service.meta && !meta) {
        meta = service.meta;
      }
      
      if (service.host) {
        host = service.host;
      }

      if (service.computerName) displayName = service.computerName;

      allIps = Array.from(new Set([...allIps, ...service.ips]));
    });

    const aggregatedInstance: DiscoveredFreeShowInstance = {
      name: displayName,
      host: host || '',
      port: ports.api || config.defaultPort,
      ip: allIps[0],
      ips: allIps,
      ports: {
        api: ports.api,
        remote: ports.remote,
        stage: ports.stage,
        control: ports.control,
        output: ports.output,
      },
      capabilities: capabilities,
      apiEnabled: capabilities.length > 0,
      meta,
    };

    this.discoveredServices.set(ip, aggregatedInstance);
  }

  private handleService(service: MdnsService): void {
    const txt = service.txt || {};
    const ips = String(txt.ips || '').split(/[,\s]+/).filter(Boolean);
    if (!ips.length && txt.ip) ips.push(txt.ip);
    if (!ips.length && service.host) ips.push(service.host);
    if (!ips.length) return;

    const primaryIP = ips[0];
    const { capability, portKey, isApi } = parseServiceCapability(service.name);
    const ipServices = this.pendingServices.get(primaryIP) || [];
    if (ipServices.some(s => s.name === service.name)) return;

    ipServices.push({
      name: service.name || primaryIP,
      host: service.host || '',
      port: service.port ?? 0,
      ips,
      capability,
      portKey,
      isApi,
      computerName: cleanHostname(txt.name),
      meta: txt.platform || txt.device ? { platform: txt.platform, device: txt.device } : undefined,
    });
    this.pendingServices.set(primaryIP, ipServices);
    this.aggregateServicesForIP(primaryIP);
    this.notifyServicesUpdatedThrottled();
  }

  private async runScan(id: number, deadline: number): Promise<void> {
    while (this.isScanning && id === this.scanId && Date.now() < deadline) {
      try {
        const found = await this.browse!('_freeshow._udp', Math.min(2500, Math.max(500, deadline - Date.now())));
        if (id !== this.scanId) return;
        found.forEach(svc => this.handleService(svc));
      } catch (error) {
        if (id !== this.scanId) return;
        ErrorLogger.error('❌ AutoDiscovery Error', 'AutoDiscoveryService', error instanceof Error ? error : new Error(String(error)));
        this.isScanning = false;
        this.clearScanTimeout();
        this.notifyError(`Discovery error: ${error}`);
        return;
      }
    }
  }

  startDiscovery(): void {
    if (!this.loadBrowse()) {
      this.notifyError('Autodiscovery requires a development build. Please use manual connection.');
      return;
    }

    if (this.isScanning) {
      ErrorLogger.info('🔄 AutoDiscovery: Restarting scan on new request', 'AutoDiscoveryService');
      this.restartDiscovery();
      return;
    }

    const config = configService.getNetworkConfig();
    ErrorLogger.info(`🔍 AutoDiscovery: Scanning for FreeShow (${config.discoveryTimeout / 1000}s)`, 'AutoDiscoveryService');

    this.discoveredServices.clear();
    this.pendingServices.clear();
    this.isScanning = true;
    this.setScanTimeout();
    void this.runScan(++this.scanId, Date.now() + config.discoveryTimeout);
  }

  stopDiscovery(): void {
    if (!this.isScanning) return;

    ErrorLogger.info('🛑 AutoDiscovery: Stopping scan', 'AutoDiscoveryService');
    this.clearScanTimeout();
    this.clearUpdateThrottle();
    this.isScanning = false;
    this.scanId++;
  }

  getDiscoveredServices(): DiscoveredFreeShowInstance[] {
    return Array.from(this.discoveredServices.values());
  }

  isActive(): boolean {
    return this.isScanning;
  }

  isAvailable(): boolean {
    return this.loadBrowse() !== null;
  }

  onServicesUpdated(callback: DiscoveryEventCallback): void {
    this.listeners.onServicesUpdated.push(callback);
  }

  onError(callback: ErrorEventCallback): void {
    this.listeners.onError.push(callback);
  }

  removeListener(event: 'onServicesUpdated' | 'onError', callback: DiscoveryEventCallback | ErrorEventCallback): void {
    if (event === 'onServicesUpdated') {
      const index = this.listeners.onServicesUpdated.indexOf(callback as DiscoveryEventCallback);
      if (index > -1) {
        this.listeners.onServicesUpdated.splice(index, 1);
      }
    } else if (event === 'onError') {
      const index = this.listeners.onError.indexOf(callback as ErrorEventCallback);
      if (index > -1) {
        this.listeners.onError.splice(index, 1);
      }
    }
  }

  removeAllListeners(): void {
    this.listeners.onServicesUpdated = [];
    this.listeners.onError = [];
  }

  restartDiscovery(): void {
    ErrorLogger.info('🔄 AutoDiscovery: Force restarting discovery...', 'AutoDiscoveryService');

    this.stopDiscovery();

    setTimeout(() => {
      this.startDiscovery();
    }, 200);
  }

  destroy(): void {
    this.stopDiscovery();
    this.removeAllListeners();
    this.discoveredServices.clear();
    this.pendingServices.clear();
    this.clearScanTimeout();
    this.clearUpdateThrottle();
  }

  private setScanTimeout(): void {
    this.clearScanTimeout();
    const config = configService.getNetworkConfig();

    this.scanTimeout = setTimeout(() => {
      const discoveredCount = this.discoveredServices.size;
      const timeoutSeconds = config.discoveryTimeout / 1000;

      if (discoveredCount === 0) {
        ErrorLogger.info(`⏰ AutoDiscovery: Scan timeout reached (${timeoutSeconds}s) with no devices found, stopping discovery`, 'AutoDiscoveryService');
        this.notifyError(`No FreeShow devices found after ${timeoutSeconds} seconds. Try manual connection or ensure FreeShow is running on your network.`);
      } else {
        ErrorLogger.info(`⏰ AutoDiscovery: Scan timeout reached (${timeoutSeconds}s), found ${discoveredCount} device(s), stopping discovery`, 'AutoDiscoveryService');
      }
      this.stopDiscovery();
    }, config.discoveryTimeout);
  }

  private clearScanTimeout(): void {
    if (this.scanTimeout) {
      clearTimeout(this.scanTimeout);
      this.scanTimeout = null;
    }
  }

  private clearUpdateThrottle(): void {
    if (this.updateThrottleTimeout) {
      clearTimeout(this.updateThrottleTimeout);
      this.updateThrottleTimeout = null;
    }
    this.pendingUpdate = false;
  }

  private notifyServicesUpdatedThrottled(): void {
    if (this.updateThrottleTimeout) {
      this.pendingUpdate = true;
      return;
    }

    this.notifyServicesUpdated();

    this.updateThrottleTimeout = setTimeout(() => {
      this.updateThrottleTimeout = null;

      if (this.pendingUpdate) {
        this.pendingUpdate = false;
        this.notifyServicesUpdated();
      }
    }, 500);
  }

  private notifyServicesUpdated(): void {
    const services = this.getDiscoveredServices();
    this.listeners.onServicesUpdated.forEach(callback => {
      try {
        callback(services);
      } catch (error) {
        ErrorLogger.error('❌ Error in services updated callback', 'AutoDiscoveryService', error instanceof Error ? error : new Error(String(error)));
      }
    });
  }

  private notifyError(error: string): void {
    ErrorLogger.info(`AutoDiscovery: ${error}`, 'AutoDiscoveryService');

    this.listeners.onError.forEach(callback => {
      try {
        callback(error);
      } catch (err) {
        ErrorLogger.error('❌ Error in error callback', 'AutoDiscoveryService', err instanceof Error ? err : new Error(String(err)));
      }
    });
  }
}

// Export singleton instance
export const autoDiscoveryService = new AutoDiscoveryService();
