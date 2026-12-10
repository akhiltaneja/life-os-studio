import { env } from 'node:process';
import { createStudioToolsHandler } from '../lib/studio-tools-server.js';

export default createStudioToolsHandler(env);
