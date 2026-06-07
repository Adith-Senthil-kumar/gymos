/**
 * Ambient module declarations.
 *
 * Drizzle's generated `migrations.js` inline-imports the raw `.sql` migration
 * files (via babel-plugin-inline-import), so TypeScript needs to know those
 * resolve to strings.
 */
declare module '*.sql' {
  const content: string;
  export default content;
}
