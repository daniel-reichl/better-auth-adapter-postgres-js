# better-auth-adapter-postgres-js

[Better Auth](https://better-auth.com) database adapter for [postgres.js](https://github.com/porsager/postgres).

## Install

```sh
npm install better-auth-adapter-postgres-js better-auth postgres
```

## Usage

```ts
import { betterAuth } from 'better-auth'
import postgres from 'postgres'
import { postgresJsAdapter } from 'better-auth-adapter-postgres-js'

const sql = postgres(process.env.DATABASE_URL!)

export const auth = betterAuth({
  database: postgresJsAdapter(sql),
})
```

See `src/types.ts` for available options.

Requires postgres.js 4.2 or later.

### Clients with a `transform`

You can pass a client that uses `postgres.camel` or another `transform`. The adapter reads its own results untransformed, so `fieldMap` and JSON values work as usual.

postgres.js still transforms the table and column names the adapter sends. With `postgres.camel`, your auth tables and columns must therefore be snake_case in the database, so set `casing: 'snake_case'`:

```ts
const sql = postgres(process.env.DATABASE_URL!, { transform: postgres.camel })

postgresJsAdapter(sql, { casing: 'snake_case' })
```

## Tests

Run all tests with `npm run test`. Integration tests need a Postgres instance (`DATABASE_URL`, e.g. `postgres://user:password@localhost:5432/test`). Run only unit tests with `npm run test unit`.

## License

MIT
