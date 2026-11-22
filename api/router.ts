import deliveryFolderSync from './delivery-folder-sync.js';
import deliveryMedia from './delivery-media.js';
import deliveryReview from './delivery-review.js';
import deliveryValidate from './delivery-validate.js';
import deliveryZip from './delivery-zip.js';
import driveList from './drive-list.js';
import driveOAuthCallback from './drive-oauth-callback.js';
import driveOAuthStart from './drive-oauth-start.js';
import driveOriginal from './drive-original.js';
import drivePreview from './drive-preview.js';
import driveStatus from './drive-status.js';
import driveZip from './drive-zip.js';
import membershipCard from './membership-card.js';
import zinipayMembership from './zinipay-membership.js';

const handlers = new Map([
  ['delivery-folder-sync', deliveryFolderSync],
  ['delivery-media', deliveryMedia],
  ['delivery-review', deliveryReview],
  ['delivery-validate', deliveryValidate],
  ['delivery-zip', deliveryZip],
  ['drive-list', driveList],
  ['drive-oauth-callback', driveOAuthCallback],
  ['drive-oauth-start', driveOAuthStart],
  ['drive-original', driveOriginal],
  ['drive-preview', drivePreview],
  ['drive-status', driveStatus],
  ['drive-zip', driveZip],
  ['membership-card', membershipCard],
  ['zinipay-membership', zinipayMembership],
]);

export const config = { maxDuration: 300 };

export default function router(
  req: Parameters<typeof membershipCard>[0],
  res: Parameters<typeof membershipCard>[1],
) {
  const route = req.query.__ramyachobi_route;
  const handler = typeof route === 'string' ? handlers.get(route) : undefined;

  if (!handler) return res.status(404).json({ error: 'Not found' });

  return handler(req, res);
}
