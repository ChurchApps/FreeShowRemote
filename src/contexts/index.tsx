
import React, { ReactNode } from 'react';
import { ConnectionProvider } from './ConnectionStateContext';
import { DiscoveryProvider } from './DiscoveryContext';
import { SettingsProvider, useSettings } from './SettingsContext';
import { ApiFavoritesProvider } from './ApiFavoritesContext';
import { FreeShowApiProvider } from './FreeShowApiContext';

const ConnectionProviderWithSettings: React.FC<{
  children: ReactNode;
  navigation?: any;
  quickActionRef?: React.MutableRefObject<any>;
}> = ({ children, navigation, quickActionRef }) => {
  const { actions } = useSettings();
  
  return (
    <ConnectionProvider 
      navigation={navigation}
      onConnectionHistoryUpdate={actions.refreshHistory}
      quickActionRef={quickActionRef}
    >
      <DiscoveryProvider autoStartDiscovery={false}>
        <FreeShowApiProvider>{children}</FreeShowApiProvider>
      </DiscoveryProvider>
    </ConnectionProvider>
  );
};

export const AppContextProvider: React.FC<{
  children: ReactNode;
  navigation?: any;
  quickActionRef?: React.MutableRefObject<any>;
}> = ({ children, navigation, quickActionRef }) => {
  return (
    <SettingsProvider>
      <ApiFavoritesProvider>
        <ConnectionProviderWithSettings navigation={navigation} quickActionRef={quickActionRef}>
          {children}
        </ConnectionProviderWithSettings>
      </ApiFavoritesProvider>
    </SettingsProvider>
  );
};

export * from './ConnectionStateContext';
export * from './DiscoveryContext';
export * from './SettingsContext';
export * from './FreeShowApiContext';
