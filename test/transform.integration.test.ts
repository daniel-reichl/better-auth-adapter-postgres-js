import postgres from 'postgres'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { createTestSchema, createTestSql, dropTestSchema } from './+helpers.ts'
import { postgresJsAdapter } from '../src/index.ts'

const url = process.env.DATABASE_URL
if (!url) throw new Error('DATABASE_URL is not set')

interface User {
  id: string
  name: string
  emailVerified: boolean
  score: number
  settings: unknown
}

describe.each([
  { name: 'camel', transform: postgres.camel },
  { name: 'pascal', transform: postgres.pascal },
])('client with the postgres.$name transform', ({ name, transform }) => {
  const schemaName = `transform_${name}_integration_test`
  const settings = { dark_mode: true, nested_list: [{ some_key: 1 }] }

  const plainSql = createTestSql()
  const sql = postgres(url, { max: 5, transform })

  const adapter = postgresJsAdapter(sql, {
    schema: schemaName,
    casing: 'snake_case',
    modelMap: { user: 'users' },
    fieldMap: { user: { id: 'user_id' } },
  })({
    user: {
      additionalFields: {
        score: { type: 'number' },
        settings: { type: 'json' },
      },
    },
  })

  const byId = (id: string) => [{ field: 'id', value: id }]

  const createUser = (email: string) =>
    adapter.create<Record<string, unknown>, User>({
      model: 'user',
      data: { name: 'Alice', email, emailVerified: true, score: 1, settings },
    })

  beforeAll(async () => {
    await createTestSchema(plainSql, schemaName)
    await plainSql.unsafe(`
      CREATE TABLE "${schemaName}"."users" (
        "user_id" TEXT PRIMARY KEY,
        "name" TEXT NOT NULL,
        "email" TEXT NOT NULL UNIQUE,
        "email_verified" BOOLEAN NOT NULL DEFAULT FALSE,
        "image" TEXT,
        "score" INTEGER NOT NULL DEFAULT 0,
        "settings" JSONB,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now()
      );
    `)
  })

  afterAll(async () => {
    await sql.end()
    await dropTestSchema(plainSql, schemaName)
  })

  it('maps fields and preserves JSON keys in every query that returns rows', async () => {
    const created = await createUser('rows@example.com')
    const expected = { id: created.id, emailVerified: true, settings }
    const where = byId(created.id)

    expect(created.id).toEqual(expect.any(String))
    expect(created).toMatchObject(expected)
    expect(await adapter.findOne<User>({ model: 'user', where })).toMatchObject(
      expected,
    )
    expect(await adapter.findMany<User>({ model: 'user', where })).toMatchObject([
      expected,
    ])
    expect(
      await adapter.findOne<User>({ model: 'user', where, select: ['id', 'settings'] }),
    ).toEqual({ id: created.id, settings })
    expect(
      await adapter.update<User>({ model: 'user', where, update: { name: 'Bob' } }),
    ).toMatchObject({ ...expected, name: 'Bob' })
    expect(
      await adapter.incrementOne<User>({
        model: 'user',
        where,
        increment: { score: 2 },
      }),
    ).toMatchObject({ ...expected, score: 3 })
    expect(await adapter.consumeOne<User>({ model: 'user', where })).toMatchObject(
      expected,
    )
  })

  it('counts rows', async () => {
    const { id } = await createUser('count@example.com')

    expect(await adapter.count({ model: 'user', where: byId(id) })).toBe(1)
    expect(await adapter.count({ model: 'user' })).toBe(1)
  })

  it('maps fields inside a transaction', async () => {
    const found = await adapter.transaction(async (trx) => {
      const created = await trx.create<Record<string, unknown>, User>({
        model: 'user',
        data: { name: 'Carol', email: 'trx@example.com', settings },
      })
      return trx.findOne<User>({ model: 'user', where: byId(created.id) })
    })

    expect(found).toMatchObject({ name: 'Carol', id: expect.any(String), settings })
  })
})
