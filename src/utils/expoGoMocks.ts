import { configService } from '../config/AppConfig';
import { DiscoveredFreeShowInstance } from '../services/AutoDiscoveryService';

/**
 * Simulated discovery results shown in Expo Go, where Bonjour is unavailable.
 * Mirrors the sample network used by the quick connect card.
 */
export const createExpoGoMockServices = (): DiscoveredFreeShowInstance[] => {
  const defaultPort = configService.getNetworkConfig().defaultPort;
  const showPorts = configService.getDefaultShowPorts();

  return [
    {
      name: 'Main Hall Server',
      host: 'main-hall.local',
      port: defaultPort,
      ip: '192.168.1.50',
      ips: ['192.168.1.50'],
      ports: {
        api: defaultPort,
        remote: showPorts.remote,
        stage: showPorts.stage,
        control: showPorts.control,
        output: showPorts.output,
      },
      capabilities: ['remoteshow', 'stageshow', 'controlshow', 'outputshow'],
      apiEnabled: true,
    },
    {
      name: 'Stage Left',
      host: 'stage-left.local',
      port: defaultPort,
      ip: '192.168.1.71',
      ips: ['192.168.1.71'],
      ports: {
        api: defaultPort,
        remote: showPorts.remote,
        stage: 0,
        control: showPorts.control,
        output: 0,
      },
      capabilities: ['remoteshow', 'controlshow'],
      apiEnabled: true,
    },
    {
      name: 'Lobby Display',
      host: 'lobby-screen.local',
      port: defaultPort,
      ip: '192.168.1.89',
      ips: ['192.168.1.89'],
      ports: {
        api: defaultPort,
        remote: 0,
        stage: 0,
        control: 0,
        output: showPorts.output,
      },
      capabilities: ['outputshow'],
      apiEnabled: true,
    },
  ];
};
