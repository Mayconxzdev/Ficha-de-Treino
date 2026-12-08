/** UI permissions are derived from the server capability, never URL alone. */
export function sharedPermissions(args: {
  urlMode: 'viewer' | 'editor';
  serverAllowsEdit: boolean;
  authenticatedUserId?: string | null;
  serverSharedProgress: boolean;
}) {
  return {
    canEdit: args.urlMode === 'editor' && args.serverAllowsEdit && Boolean(args.authenticatedUserId),
    canSeeSets: args.serverSharedProgress,
  };
}