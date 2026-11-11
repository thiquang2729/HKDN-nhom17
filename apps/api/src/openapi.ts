import { readFileSync } from 'node:fs';
import { parse } from 'yaml';
import type { Express } from 'express';
import swaggerUi from 'swagger-ui-express';

// Same relative path from src/ and dist/. Do not duplicate the API contract.
// The checked-in contract reuses many YAML anchors. This exception is only for
// this trusted local file; never apply it to user-provided YAML.
const document = parse(
  readFileSync(new URL('../../../.spec/api/openapi.yaml', import.meta.url), 'utf8'),
  { maxAliasCount: -1 },
) as Record<string, unknown>;

export function mountOpenApi(app: Express) {
  app.get('/api/openapi.json', (_req, res) => {
    res.json(document);
  });
  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(document, {
    customSiteTitle: 'HKDN — API reference',
    swaggerOptions: {
      docExpansion: 'none',
      displayRequestDuration: true,
      persistAuthorization: false,
      validatorUrl: null,
      queryConfigEnabled: false,
      tagsSorter: 'alpha',
      operationsSorter: 'alpha',
    },
  }));
}
