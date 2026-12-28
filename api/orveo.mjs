import app from '../backend/server.mjs';

export default function handler(req, res) {
  const url = new URL(req.url, 'http://localhost');

  if (url.pathname === '/api/orveo') {
    const route =
      url.searchParams.get('__orveo_path') ??
      req.query?.__orveo_path;

    if (typeof route !== 'string' ||
        !/^\/(api|auth)\/[^?#]+$/.test(route)) {
      return res.status(404).json({
        error: 'Route inconnue'
      });
    }

    url.pathname = route;
  }

  url.searchParams.delete('__orveo_path');
  req.url = url.pathname + url.search;

  return app(req, res);
}