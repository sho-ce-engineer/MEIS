import { app } from '~/server/v2/app';

export default defineEventHandler((event) => {
  return app.fetch(toWebRequest(event));
});
