import * as QuickActions from 'expo-quick-actions';
import { Platform } from 'react-native';
import { ConnectionHistory } from '../repositories';
import { ErrorLogger } from './ErrorLogger';

class QuickActionsService {
  async updateRecentConnections(history: ConnectionHistory[]): Promise<void> {
    if (Platform.OS !== 'android' && Platform.OS !== 'ios') {
      return;
    }

    try {
      const recentConnections = [...history]
        .sort((a, b) => new Date(b.lastUsed).getTime() - new Date(a.lastUsed).getTime())
        .slice(0, 3);

      const quickActions: QuickActions.Action[] = recentConnections.map(connection => ({
        id: `connect-${connection.id}`,
        title: connection.nickname || connection.host,
        subtitle: connection.nickname ? connection.host : undefined,
        icon: Platform.OS === 'ios' ? 'symbol:wifi' : 'wifi_shortcut',
        params: {
          type: 'connect-history',
          connectionId: connection.id,
          host: connection.host,
          nickname: connection.nickname || '',
        },
      }));

      await QuickActions.setItems(quickActions);

      ErrorLogger.info(`Updated quick actions: ${quickActions.length}`, 'QuickActionsService');
    } catch (error) {
      ErrorLogger.error('Failed to update quick actions', 'QuickActionsService', error instanceof Error ? error : new Error(String(error)));
    }
  }

  async clearQuickActions(): Promise<void> {
    if (Platform.OS !== 'android' && Platform.OS !== 'ios') {
      return;
    }

    try {
      await QuickActions.setItems([]);
      ErrorLogger.info('Cleared quick actions', 'QuickActionsService');
    } catch (error) {
      ErrorLogger.error('Failed to clear quick actions', 'QuickActionsService', error instanceof Error ? error : new Error(String(error)));
    }
  }

  getInitialAction(): QuickActions.Action | null {
    try {
      return QuickActions.initial || null;
    } catch (error) {
      ErrorLogger.error('Failed to get initial action', 'QuickActionsService', error instanceof Error ? error : new Error(String(error)));
      return null;
    }
  }
}

export const quickActionsService = new QuickActionsService();
