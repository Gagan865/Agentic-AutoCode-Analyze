let lastRepoContext = null;

export function setLastRepoContext(ctx) {
  lastRepoContext = ctx;
}

export function getLastRepoContext() {
  return lastRepoContext;
}
