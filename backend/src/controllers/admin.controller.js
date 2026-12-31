import * as adminService from '../services/admin.service.js';

export async function listUsers(req, res) {
  res.json(await adminService.listUsers(Number(req.query.page ?? 1)));
}

export async function updateUser(req, res) {
  await adminService.setUserDisabled(req.params.id, req.body.isDisabled);
  res.status(204).end();
}
