import { createBridge } from '@common/bridgeFactory.js';

export const { isMock, invoke, getContext, initTheme, openLink } = createBridge(() => import('./mock/bridge.js'));
