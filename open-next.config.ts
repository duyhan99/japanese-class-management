// OpenNext adapter for Cloudflare Workers (ADR-013). Every page renders per
// request (CSP nonce, SEC-09), so no incremental cache is configured.
import { defineCloudflareConfig } from '@opennextjs/cloudflare';

export default defineCloudflareConfig();
