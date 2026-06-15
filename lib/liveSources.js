'use strict';

/**
 * Live data layer (optional).
 *
 * By default the dashboard runs in SNAPSHOT mode and the assistant refreshes
 * data/snapshot.json via its ClickUp / Gmail / Google Calendar integrations.
 *
 * If you later want the app to pull data DIRECTLY from the APIs (so it never
 * needs the assistant to refresh), set the environment variables below and
 * implement fetchAll(). The server will then prefer live data automatically
 * and fall back to the snapshot on any error.
 *
 * Expected env vars (none are required for snapshot mode):
 *   CLICKUP_API_TOKEN          personal ClickUp API token
 *   CLICKUP_TEAM_ID            workspace id (9012620515)
 *   GOOGLE_OAUTH_CLIENT_ID     for Gmail + Calendar
 *   GOOGLE_OAUTH_CLIENT_SECRET
 *   GOOGLE_OAUTH_REFRESH_TOKEN
 */

function isConfigured() {
  // Live mode is off until real credentials AND an implementation exist.
  // Returning false keeps the app in reliable snapshot mode.
  return false;
}

async function fetchAll() {
  // TODO: implement direct API calls and return an object with the same
  // shape as data/snapshot.json (games, producers, milestones, meetings,
  // partnerThreads, salesCalendar, ...).
  throw new Error('Live mode is not implemented; using snapshot.');
}

module.exports = { isConfigured, fetchAll };
