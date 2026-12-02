import { ErrorLogger } from './ErrorLogger';
import { configService } from '../config/AppConfig';

export type PingFailureReason = 'timeout' | 'unreachable' | 'http';

export interface PingResult {
  reason?: PingFailureReason;
  isReachable: boolean;
  responseTime?: number;
  error?: string;
}

export interface PortPingResult {
  reason?: PingFailureReason;
  port: number;
  isReachable: boolean;
  responseTime?: number;
  error?: string;
}

export interface InterfaceValidationResult {
  remote: number;
  stage: number;
  control: number;
  output: number;
  api: number;
  validatedPorts: PortPingResult[];
  hasEnabledInterfaces: boolean;
}

const pingReason = (error: unknown): PingFailureReason =>
  error instanceof Error && error.name === 'AbortError' ? 'timeout' : 'unreachable';

/**
 * Service for validating FreeShow interface ports and host connectivity
 */
export class InterfacePingService {
  private readonly logContext = 'InterfacePingService';
  private readonly timeout = configService.getNetworkConfig().interfacePingTimeout;

  /**
   * Test a specific port on a host
   */
  async pingPort(host: string, port: number): Promise<PortPingResult> {
    const startTime = Date.now();
    
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), this.timeout);

      const _response = await fetch(`http://${host}:${port}`, {
        method: 'HEAD',
        signal: controller.signal,
        headers: { 'Cache-Control': 'no-cache' }
      });
      
      clearTimeout(timeoutId);
      const responseTime = Date.now() - startTime;
      
      return {
        port,
        isReachable: true,
        responseTime
      };
      
    } catch (error) {
      const responseTime = Date.now() - startTime;
      return {
        port,
        isReachable: false,
        responseTime,
        reason: pingReason(error),
        error: error instanceof Error ? error.message : String(error)
      };
    }
  }

  /**
   * Ask a Socket.IO server whether it is really there. FreeShow's API is Socket.IO, so its handshake
   * endpoint answers with a session id when the API is on and nothing at all when it is off.
   */
  async pingApi(host: string, port: number): Promise<PortPingResult> {
    const startTime = Date.now();
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.timeout);
    try {
      const response = await fetch(`http://${host}:${port}/socket.io/?EIO=4&transport=polling`, {
        signal: controller.signal,
        headers: { 'Cache-Control': 'no-cache' },
      });
      const body = await response.text();
      const isReachable = response.ok && body.startsWith('0');
      return { port, isReachable, responseTime: Date.now() - startTime, reason: isReachable ? undefined : 'http' };
    } catch (error) {
      return {
        port,
        isReachable: false,
        responseTime: Date.now() - startTime,
        reason: pingReason(error),
        error: error instanceof Error ? error.message : String(error),
      };
    } finally {
      clearTimeout(timeoutId);
    }
  }

  /**
   * Validate interface ports by testing their connectivity
   * Returns actual reachability - disables unreachable interfaces
   */
  async validateInterfacePorts(host: string, ports: {
    remote: number;
    stage: number;
    control: number;
    output: number;
    api: number;
  }): Promise<InterfaceValidationResult> {
    const finalPorts = { ...ports };

    // Test all non-zero ports in parallel for speed
    const portsToTest = Object.entries(ports).filter(([_, port]) => port > 0);
    
    if (portsToTest.length === 0) {
      return { ...finalPorts, validatedPorts: [], hasEnabledInterfaces: false };
    }
    
    const pingPromises = portsToTest.map(([interfaceName, port]) =>
      (interfaceName === 'api' ? this.pingApi(host, port) : this.pingPort(host, port)).then(result => ({ interfaceName, result }))
    );

    const pingResults = await Promise.all(pingPromises);
    const validatedPorts: PortPingResult[] = [];

    for (const { interfaceName, result } of pingResults) {
      validatedPorts.push(result);
      
      if (!result.isReachable) {
        finalPorts[interfaceName as keyof typeof ports] = 0;
        ErrorLogger.info(`Disabled ${interfaceName} interface - port ${result.port} not responding`, this.logContext);
      } else {
        ErrorLogger.info(`Validated ${interfaceName} interface on port ${result.port}`, this.logContext);
      }
    }

    return {
      ...finalPorts,
      validatedPorts,
      hasEnabledInterfaces: Object.values(finalPorts).some(port => port > 0)
    };
  }

  /**
   * Test host connectivity on common FreeShow ports
   */
  async pingHost(host: string): Promise<PingResult> {
    const startTime = Date.now();
    
    try {
      const defaultPort = configService.getNetworkConfig().defaultPort;
      const testPorts = [defaultPort, 80, 443];
      let lastReason: PingFailureReason = 'unreachable';

      // Probe the ports in parallel; the first one to answer wins.
      const reachable = await new Promise<boolean>(resolve => {
        let pending = testPorts.length;
        testPorts.forEach(async port => {
          try {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), this.timeout);
            const response = await fetch(`http://${host}:${port}`, {
              method: 'HEAD',
              signal: controller.signal,
              headers: { 'Cache-Control': 'no-cache' }
            });
            clearTimeout(timeoutId);

            ErrorLogger.debug(`Host ${host} is reachable on port ${port}`, this.logContext, {
              host, port, responseTime: Date.now() - startTime, status: response.status
            });
            resolve(true);
          } catch (e) {
            lastReason = pingReason(e);
            if (--pending === 0) resolve(false);
          }
        });
      });

      if (reachable) {
        return { isReachable: true, responseTime: Date.now() - startTime };
      }

      const responseTime = Date.now() - startTime;
      return {
        isReachable: false,
        responseTime,
        reason: lastReason,
        error: 'Host not reachable on tested ports'
      };
      
    } catch (error) {
      const responseTime = Date.now() - startTime;
      ErrorLogger.warn(`Failed to ping host ${host}`, this.logContext, 
        error instanceof Error ? error : new Error(String(error))
      );
      
      return {
        isReachable: false,
        responseTime,
        reason: pingReason(error),
        error: error instanceof Error ? error.message : String(error)
      };
    }
  }
}

export const interfacePingService = new InterfacePingService();
