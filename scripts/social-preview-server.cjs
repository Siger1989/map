'use strict';

// Loopback-only browser QA adapter. Every run starts with an empty, in-memory store.
const { createServer } = require('node:http');
const { createHandler } = require('../uniCloud-alipay/cloudfunctions/shantu-team-social');

const { createStore } = require('../uniCloud-alipay/cloudfunctions/shantu-team-social/store');
const { localDatabase } = require('../tests/support/social-memory-db.cjs');

const handle = createHandler(createStore(localDatabase()));
const port = Number(process.argv[2] ?? 9368);
const server = createServer(async (request, response) => {
  if (request.url !== '/shantu-social') {
    response.writeHead(404).end();
    return;
  }

  let requestBody = '';
  try {
    request.setEncoding('utf8');
    for await (const chunk of request) {
      requestBody += chunk;
      if (Buffer.byteLength(requestBody) > 32 * 1024) {
        response.writeHead(413).end();
        return;
      }
    }

    const result = await handle({
      httpMethod: request.method,
      headers: request.headers,
      body: requestBody,
    });
    response.writeHead(result.statusCode, result.headers).end(result.body);
  } catch {
    response.writeHead(500).end();
  }
});
server.listen(port, '127.0.0.1', () => {
  console.log('Social browser QA server listening on 127.0.0.1:' + server.address().port);
});
