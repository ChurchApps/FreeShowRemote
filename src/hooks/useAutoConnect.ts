import { useState, useEffect } from 'react';
import { settingsRepository } from '../repositories';
import { ErrorLogger } from '../services/ErrorLogger';

/** Checks if auto-connect should be attempted. */
export const useAutoConnectExpected = () => {
  const [autoConnectExpected, setAutoConnectExpected] = useState<boolean | null>(null);

  useEffect(() => {
    const checkAutoConnectConditions = async () => {
      try {
        const [appSettings, lastConnection] = await Promise.all([
          settingsRepository.getAppSettings(),
          settingsRepository.getLastConnection(),
        ]);
        if (!appSettings.autoReconnect) {
          setAutoConnectExpected(false);
          return;
        }

        const shouldAutoConnect = !!(lastConnection && lastConnection.host);
        setAutoConnectExpected(shouldAutoConnect);

        ErrorLogger.info('[AutoConnectCheck] Conditions checked', 'useAutoConnectExpected', {
          autoReconnect: appSettings.autoReconnect,
          hasLastConnection: !!lastConnection?.host,
          shouldAutoConnect
        });
      } catch (error) {
        ErrorLogger.error('[AutoConnectCheck] Error checking conditions', 'useAutoConnectExpected', error instanceof Error ? error : new Error(String(error)));
        setAutoConnectExpected(false);
      }
    };

    checkAutoConnectConditions();
  }, []);

  return autoConnectExpected;
};

/** True only on the very first launch: no computer has ever been connected. null until known. */
export const useIsFirstLaunch = () => {
  const [firstLaunch, setFirstLaunch] = useState<boolean | null>(null);

  useEffect(() => {
    settingsRepository
      .getLastConnection()
      .then(last => setFirstLaunch(!last?.host))
      .catch(() => setFirstLaunch(false));
  }, []);

  return firstLaunch;
};
