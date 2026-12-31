import * as websiteService from '../services/website.service.js';

export async function list(req, res) {
  res.json({ websites: await websiteService.listWebsites(req.user) });
}

export async function create(req, res) {
  const website = await websiteService.addWebsite(req.user, req.body.url);
  res.status(201).json({ website });
}

export async function getOne(req, res) {
  res.json({ website: await websiteService.getWebsite(req.user, req.params.id) });
}

export async function audit(req, res) {
  const run = await websiteService.auditWebsite(req.user, req.params.id);
  res.status(202).json({ run });
}

export async function update(req, res) {
  await websiteService.updateSchedule(req.user, req.params.id, req.body.schedule);
  res.status(204).end();
}

export async function changeUrl(req, res) {
  res.json({ website: await websiteService.changeUrl(req.user, req.params.id, req.body.url) });
}

export async function remove(req, res) {
  await websiteService.deleteWebsite(req.user, req.params.id);
  res.status(204).end();
}
