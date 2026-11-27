// Optional ImageTag Studio utility server. The web client works without it.
import { createApp } from './src/app.js';
import { config } from './src/utils/config.js';

const app = createApp();
app.listen(config.port, config.host, () => {
  console.log(`ImageTag Studio server listening on http://${config.host}:${config.port}`);
});
