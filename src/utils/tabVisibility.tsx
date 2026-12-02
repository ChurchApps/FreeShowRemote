import React, { createContext, useContext } from 'react';

const TabVisibleContext = createContext(true);

/** Tells a tab's screen whether it is the one on show. Hidden tabs stay mounted, but must not animate. */
export const TabVisibleProvider: React.FC<{ visible: boolean; children: React.ReactNode }> = ({ visible, children }) => (
  <TabVisibleContext.Provider value={visible}>{children}</TabVisibleContext.Provider>
);

export const useTabVisible = () => useContext(TabVisibleContext);
