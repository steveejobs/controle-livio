export function authenticationDestination(next: string | null, origin: string): string | undefined {
  if (!next?.startsWith('/')) return next ? undefined : '/';
  try {
    const destination = new URL(next, origin);
    return destination.origin === new URL(origin).origin
      ? `${destination.pathname}${destination.search}${destination.hash}`
      : undefined;
  } catch {
    return undefined;
  }
}

export function previewAuthAccessUrl(
  requestOrigin: string,
  deploymentHost: string | undefined,
): string | undefined {
  if (!deploymentHost || !/^[a-z0-9-]+\.vercel\.app$/.test(deploymentHost)) return undefined;
  const deploymentOrigin = `https://${deploymentHost}`;
  if (requestOrigin !== deploymentOrigin) return undefined;
  return `${deploymentOrigin}/v1/auth/access`;
}
