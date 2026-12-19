import {sqliteTable,text,integer} from 'drizzle-orm/sqlite-core'
export const accounts=sqliteTable('accounts',{
 username:text('username').primaryKey(),
 digest:text('digest').notNull(),
 temporary:integer('temporary').notNull(),
 failures:integer('failures').notNull().default(0),
 untilTime:integer('until_time').notNull().default(0),
 version:integer('version').notNull().default(1),
 data:text('data').notNull()
})
export const access=sqliteTable('access',{
 visitor:text('visitor').primaryKey(),
 username:text('username').notNull(),
 expires:integer('expires').notNull(),
})
export const operator=sqliteTable('operator',{id:integer('id').primaryKey(),visitor:text('visitor').notNull()})
