import { prismaAdapter } from "@better-auth/prisma-adapter";
import { betterAuth } from "better-auth";
import { admin } from "better-auth/plugins";

import { prisma } from "./prisma";

const baseURL = process.env.BETTER_AUTH_URL ?? "http://localhost:3000";
const appURL = process.env.NEXT_PUBLIC_APP_URL ?? baseURL;

// Comma-separated list. `*` allows requests from any origin.
const configuredTrustedOrigins = process.env.BETTER_AUTH_TRUSTED_ORIGINS?.split(
  ","
)
  .map((origin) => origin.trim())
  .filter(Boolean);

// Development defaults to a wildcard so the app can be reached through
// localhost, a LAN IP or a tunnel without an origin mismatch. Production keeps
// the explicit list unless BETTER_AUTH_TRUSTED_ORIGINS overrides it.
const trustedOrigins =
  configuredTrustedOrigins && configuredTrustedOrigins.length > 0
    ? configuredTrustedOrigins
    : process.env.NODE_ENV === "production"
      ? [baseURL, appURL]
      : ["*"];

export const auth = betterAuth({
  database: prismaAdapter(prisma, {
    provider: "postgresql",
  }),
  baseURL,
  secret: process.env.BETTER_AUTH_SECRET,
  trustedOrigins,
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    autoSignIn: true,
  },
  session: {
    expiresIn: 60 * 60 * 24 * 7,
    updateAge: 60 * 60 * 24,
  },
  user: {
    additionalFields: {
      department: { type: "string", required: false, input: false },
      title: { type: "string", required: false, input: false },
      avatarColor: { type: "string", required: false, input: false },
    },
  },
  plugins: [
    admin({
      defaultRole: "employee",
      adminRoles: ["admin"],
    }),
  ],
  advanced: {
    database: {
      joins: true,
    },
  },
});
