import StockHistory from '../models/StockHistory.js';

export async function logStockChange({
  asset = null,
  assetName,
  assetSku,
  base,
  action,
  change,
  beforeQuantity,
  afterQuantity,
  details,
  performedBy,
}) {
  return StockHistory.create({
    asset,
    assetName,
    assetSku,
    base,
    action,
    change,
    beforeQuantity,
    afterQuantity,
    details,
    performedBy,
  });
}

// Helper: returns the user's base ID string if they are a Base Commander, else null
export function getCommanderBaseId(user) {
  if (user.role !== 'base_commander') return null;
  return user.base?._id?.toString() || user.base?.toString() || null;
}

// Helper: resolves effective base filter based on role and optional query param
export function resolveBaseScope(user, requestedBaseId) {
  const commanderBaseId = getCommanderBaseId(user);
  if (commanderBaseId) return commanderBaseId;
  return requestedBaseId && requestedBaseId !== 'all' ? requestedBaseId : null;
}
