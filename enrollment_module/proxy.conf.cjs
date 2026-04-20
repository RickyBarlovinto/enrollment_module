const backendTarget = process.env.ENROLLMENT_API_TARGET || process.env.API_PROXY_TARGET || 'http://127.0.0.1:8000';

module.exports = {
  '/api': {
    target: backendTarget,
    secure: false,
    changeOrigin: true,
    logLevel: 'info',
    configure: (proxy) => {
      proxy.on('error', (error, _req, res) => {
        if (res.headersSent) {
          return;
        }

        res.writeHead(502, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          message: `Unable to reach the Laravel API at ${backendTarget}. Start the backend server or set ENROLLMENT_API_TARGET to the correct URL.`,
          error: error.code ?? 'PROXY_ERROR',
        }));
      });
    },
  },
};
