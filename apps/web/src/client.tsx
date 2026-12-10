import { createContext, useContext } from 'react';
import { createClient, type TrackerClient } from '@jat/shared';

export type ClientFactory = (url: string) => TrackerClient;

/** How pages get a client for a URL. Tests swap in a fake through the provider. */
const ClientFactoryContext = createContext<ClientFactory>((url) => defaultClientFactory(url));

export const ClientFactoryProvider = ClientFactoryContext.Provider;
export const useClientFactory = (): ClientFactory => useContext(ClientFactoryContext);

export const defaultClientFactory: ClientFactory = (url) => createClient(url);
