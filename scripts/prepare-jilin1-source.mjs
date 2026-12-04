#!/usr/bin/env node
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const OFFICIAL_TEMPLATE = 'https://api.jl1mall.com/getMap/{z}/{x}/{y}';
const ATTRIBUTION = '吉林一号切片影像套件';
const DEFAULT_MIN_ZOOM = 0;
const DEFAULT_MAX_ZOOM = 18;

function parseEnv(text) {
  const values = new Map();
  for (const sourceLine of text.split(/\r?\n/)) {
    const line = sourceLine.trim();
    if (!line || line.startsWith('#')) continue;
    const match = /^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(line);
    if (!match) throw new Error('环境文件格式无效');
    const [, key, rawValue] = match;
    if (values.has(key)) throw new Error('环境文件含重复字段');
    let value = rawValue.trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'")))
      value = value.slice(1, -1);
    if (/[\r\n\0]/.test(value) || value.length > 512) throw new Error('环境字段格式无效');
    values.set(key, value);
  }
  return values;
}

function requireCredential(values, key) {
  const value = values.get(key)?.trim();
  if (!value) throw new Error('缺少所需的吉林一号授权字段；未生成配置');
  if (value.length > 512 || /[\u0000-\u001f\u007f]/.test(value)) throw new Error('授权字段格式无效；未生成配置');
  return value;
}

export function buildJilin1Source(values) {
  const mk = requireCredential(values, 'JILIN1_MK');
  const tk = requireCredential(values, 'JILIN1_TK');
  const pro = values.get('JILIN1_PRO')?.trim();
  if (pro && (pro.length > 512 || /[\u0000-\u001f\u007f]/.test(pro))) throw new Error('项目字段格式无效；未生成配置');

  const query = new URLSearchParams({ mk, tk });
  if (pro) query.set('pro', pro);
  const tiles = [`${OFFICIAL_TEMPLATE}?${query.toString()}`];
  return {
    version: 1,
    legacyMapCount: 0,
    maps: [{
      name: '吉林一号切片影像',
      kind: 'online',
      format: 'XYZ',
      attribution: ATTRIBUTION,
      tiles,
      minzoom: DEFAULT_MIN_ZOOM,
      maxzoom: DEFAULT_MAX_ZOOM,
      tileSize: 256,
      scheme: 'xyz',
      datum: 'wgs84',
      detail: '0–18级为旧版手册范围；当前账户可用级别、覆盖和更新情况需以账户服务说明核实。',
    }],
  };
}

function parseArgs(args) {
  let envFile = '';
  let outputFile = '';
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (arg === '--env-file' && args[index + 1]) envFile = args[++index];
    else if (arg === '--output' && args[index + 1]) outputFile = args[++index];
    else throw new Error('用法：--env-file <显式环境文件> [--output <新文件路径>]');
  }
  if (!envFile) throw new Error('必须显式指定 --env-file；不会搜索环境变量或其他文件');
  return { envFile: resolve(envFile), outputFile: outputFile ? resolve(outputFile) : '' };
}

export async function prepareJilin1Source({ envFile, outputFile = '' }) {
  let envText;
  try { envText = await readFile(envFile, 'utf8'); }
  catch { throw new Error('无法读取显式指定的环境文件'); }
  const config = buildJilin1Source(parseEnv(envText));
  const target = outputFile || resolve('.openai', `jilin1-source-${Date.now()}.json`);
  await mkdir(dirname(target), { recursive: true });
  const content = `${JSON.stringify(config, null, 2)}\n`;
  try {
    await writeFile(target, content, { encoding: 'utf8', flag: 'wx', mode: 0o600 });
  } catch (error) {
    if (error?.code === 'EEXIST') throw new Error('输出文件已存在；为保护本地文件，本次未覆盖');
    throw new Error('写入输出文件失败；未覆盖已有文件');
  }
  return target;
}

async function main() {
  try {
    const options = parseArgs(process.argv.slice(2));
    const target = await prepareJilin1Source(options);
    process.stdout.write(`已生成本机吉林一号图源配置：${target}\n`);
    process.stdout.write('配置仅声明XYZ；级别与服务覆盖仍需按当前账户核实。\n');
  } catch (error) {
    process.stderr.write(`${error instanceof Error ? error.message : '生成失败'}\n`);
    process.exitCode = 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) await main();
