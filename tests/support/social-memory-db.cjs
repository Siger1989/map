'use strict';

const assert = require('node:assert/strict');
const REPLACE = Symbol('replace value');

function localDatabase() {
  const tables = new Map();
  function collection(name, backing = tables) {
    if (!backing.has(name)) backing.set(name, new Map());
    const rows = backing.get(name);
    return {
      async add(row) {
        if (rows.has(row._id)) throw new Error('duplicate ID');
        rows.set(row._id, structuredClone(row));
      },
      doc(id) {
        return {
          async get() {
            const row = structuredClone(rows.get(id) ?? null);
            return { data: backing !== tables ? row : row ? [row] : [] };
          },
          async update(values) {
            assert.ok(rows.has(id));
            const previous = rows.get(id);
            const updates = Object.entries(values).map(([key, value]) => {
              if (value && typeof value === 'object' && REPLACE in value) return [key, value[REPLACE]];
              if (value && typeof value === 'object' && !Array.isArray(value) && previous[key] === null) {
                throw new Error('cannot add nested fields to a null value');
              }
              return [key, value];
            });
            rows.set(id, { ...previous, ...structuredClone(Object.fromEntries(updates)) });
          },
        };
      },
      where(criteria) {
        let data = [...rows.values()].filter(row => Object.entries(criteria).every(([field, value]) =>
          typeof value === 'function' ? value(row[field]) :
            Array.isArray(row[field]) ? row[field].includes(value) : value === row[field]));
        return {
          orderBy(field, direction) {
            data.sort((a, b) => a[field] === b[field] ? 0 :
              (a[field] < b[field] ? -1 : 1) * (direction === 'desc' ? -1 : 1));
            return this;
          },
          field(keep) {
            data = data.map(row => Object.fromEntries(Object.entries(row).filter(([key]) => keep[key])));
            return this;
          },
          limit(count) {
            data = data.slice(0, count);
            return this;
          },
          async get() {
            return { data: structuredClone(data) };
          },
        };
      },
    };
  }

  let last = Promise.resolve();
  return {
    tables,
    collection: name => collection(name),
    command: {
      in: values => actual => values.includes(actual),
      lt: value => actual => actual < value,
      gt: value => actual => actual > value,
      set: value => ({ [REPLACE]: value }),
    },
    runTransaction() {
      throw new Error('Alipay wrapper does not await the transaction callback');
    },
    async startTransaction() {
      const previous = last;
      let unlock;
      last = new Promise(resolve => { unlock = resolve; });
      await previous;
      const pending = structuredClone(tables);
      return {
        collection: name => collection(name, pending),
        async commit() {
          await new Promise(resolve => setImmediate(resolve));
          for (const [name, rows] of pending) tables.set(name, rows);
          unlock();
        },
        async rollback() {
          unlock();
        },
      };
    },
  };
}

module.exports = { localDatabase };
