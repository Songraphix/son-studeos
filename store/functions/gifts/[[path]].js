// The files themselves stay closed. People get them from /get/ after they sign up.
export const onRequest = () => new Response('Not found', { status: 404 });
