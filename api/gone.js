export default function gone(request, response) {
  response.statusCode = 410;
  response.setHeader('Content-Type', 'text/plain; charset=utf-8');
  response.setHeader('X-Robots-Tag', 'noindex');
  response.setHeader('Cache-Control', 'public, max-age=86400');
  response.end(request.method === 'HEAD' ? undefined : '410 Gone');
}
