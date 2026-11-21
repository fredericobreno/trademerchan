/** Subdomain of the current page: `aurora.localhost:5173` → `aurora`. */
export const currentSubdomain = () => {
  const [first, ...rest] = window.location.hostname.split('.');
  return rest.length > 0 ? (first ?? null) : null;
};

export const isPlatformPortal = () => currentSubdomain() === 'admin';
