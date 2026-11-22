#!/usr/bin/env node
/**
 * Cria o usuário de demonstração com seis meses de uso (kakeibo@gmail.com).
 *
 *   npm run seed:demo              cria o usuário (aborta se já existir)
 *   npm run seed:demo -- --reset   apaga o usuário de demonstração e cria de novo
 *
 * Variáveis (opcionais):
 *   API_URL       endereço da API              (padrão http://localhost:3000)
 *   SEED_DB_URL   banco para os ajustes finais (padrão DB_URL do .env)
 *
 * Quase tudo é feito pela própria API (HTTP), então todas as regras de negócio valem. Três coisas
 * a API não permite e são ajustadas direto no banco, só para esse usuário: a senha "kakeibo" (a API
 * exige 8 caracteres no cadastro), as datas antigas de transferências, aportes e carteiras (a API
 * grava "agora") e a meta expirada (o prazo precisa estar no futuro ao criar). Sem acesso ao banco o
 * script ainda funciona, mas a senha fica como SEED_FALLBACK_PASSWORD e esses três ajustes são pulados.
 */
import 'dotenv/config';

const API = (process.env.API_URL ?? 'http://localhost:3000').replace(/\/$/, '');
const DB_URL = process.env.SEED_DB_URL ?? process.env.DB_URL;
const RESET = process.argv.includes('--reset');

const EMAIL = 'kakeibo@gmail.com';
const USERNAME = 'kakeibo';
const NAME = 'Kakeibo Demo';
const PASSWORD = 'kakeibo'; // senha final (exige o banco)
const FALLBACK_PASSWORD = 'kakeibo123'; // se não houver acesso ao banco

const MONTHS = 6;
const DAY = 86_400_000;
const now = new Date();

// ---------- utilidades ----------

let seed = 20240607;
const rand = () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const between = (min, max) => Math.round((min + rand() * (max - min)) * 100) / 100;
const pick = (list) => list[Math.floor(rand() * list.length)];
const money = (n) => n.toFixed(2);

/** Dia `day` (1–31) do mês que fica `back` meses antes do atual, às `hour`h. */
const when = (back, day, hour = 12) => {
    const d = new Date(now.getFullYear(), now.getMonth() - back, 1, hour, rand() * 50 | 0);
    const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    d.setDate(Math.min(day, last));
    return d;
};
const daysAgo = (n, hour = 11) => new Date(now.getTime() - n * DAY - (now.getHours() - hour) * 3_600_000);
const inPast = (d) => d.getTime() <= now.getTime() - 60_000;

let cookie = '';
async function api(method, path, body) {
    const response = await fetch(`${API}${path}`, {
        method,
        headers: { ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...(cookie ? { Cookie: cookie } : {}) },
        ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
    if (path === '/auth/login' && response.ok) {
        const set = response.headers.getSetCookie?.() ?? [response.headers.get('set-cookie') ?? ''];
        cookie = set.map((c) => c.split(';')[0]).filter(Boolean).join('; ');
    }
    const text = await response.text();
    const json = text ? JSON.parse(text) : null;
    if (!response.ok) {
        // `errors` é um objeto { code, type, message, details } (e não uma lista); `message` no topo é sempre genérica.
        const e = Array.isArray(json?.errors) ? json.errors[0] : json?.errors;
        const extra = e?.details ? ` ${JSON.stringify(e.details)}` : '';
        const detail = e ? `${e.code ?? ''} ${e.message ?? ''}${extra}`.trim() : (json?.message ?? text);
        const error = new Error(`${method} ${path} → ${response.status} ${detail}`);
        error.status = response.status;
        throw error;
    }
    return json && 'data' in json ? json.data : json;
}

/** A API devolve listas ora como array, ora embrulhadas (ex.: `{ goals: [...] }`); isto aceita as duas formas. */
const asList = (data, key) => (Array.isArray(data) ? data : Array.isArray(data?.[key]) ? data[key] : []);

const warnings = [];
/** Executa um passo; se a API recusar, registra e segue (o resto do cenário continua válido). */
async function attempt(label, fn) {
    try {
        return await fn();
    } catch (error) {
        warnings.push(`${label}: ${error.message}`);
        if (warnings.length <= 5) console.warn(`  ! ${label}: ${error.message}`); // mostra as primeiras falhas na hora
        return undefined;
    }
}

// ---------- banco (ajustes que a API não faz) ----------

let db = null;
async function connectDb() {
    if (!DB_URL) return;
    try {
        const { default: pg } = await import('pg');
        const client = new pg.Client({ connectionString: DB_URL, ssl: /sslmode=require|render\.com/.test(DB_URL) ? { rejectUnauthorized: false } : undefined });
        await client.connect();
        db = client;
    } catch (error) {
        console.warn(`! Sem acesso ao banco (${error.message}). Os ajustes diretos serão pulados.`);
    }
}

// ---------- cenário ----------

const WALLETS = [
    { key: 'conta', name: 'Conta corrente', balance: 5200 },
    { key: 'poupanca', name: 'Poupança', balance: 18000 },
    { key: 'dinheiro', name: 'Dinheiro', balance: 300 },
    { key: 'invest', name: 'Investimentos', balance: 22000 },
];
const CUSTOM_CATEGORIES = ['Salário', 'Freelance', 'Assinaturas', 'Pets', 'Presentes'];

/**
 * As categorias padrão podem existir em português ou em inglês, conforme a versão da API que criou o usuário.
 * O cenário usa os nomes em português; aqui cada um aponta para os nomes equivalentes.
 */
const DEFAULT_CATEGORY_ALIASES = {
    Alimentação: ['food'],
    Transporte: ['transportation', 'transport'],
    Moradia: ['housing'],
    Saúde: ['health'],
    Educação: ['education'],
    Lazer: ['entertainment', 'leisure'],
    Compras: ['shopping'],
    Contas: ['bills'],
    Outros: ['other', 'others'],
};
const normalize = (name) => name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();

/** Linha do tempo: tudo é executado em ordem de data, para os saldos baterem como na vida real. */
function buildTimeline() {
    const events = [];
    const add = (date, event) => inPast(date) && events.push({ date, ...event });
    const tx = (date, type, wallet, category, description, amount) => add(date, { kind: 'tx', type, wallet, category, description, amount });
    // Fator de gasto do mês (back = meses atrás): meses mais apertados e mais folgados, para o gráfico variar.
    const SPEND = { 5: 0.8, 4: 1.3, 3: 0.9, 2: 1.45, 1: 0.85, 0: 1.15 };
    const SALARY = { 5: 6200, 4: 6800, 3: 6800, 2: 8100, 1: 6800, 0: 7400 };
    // Valores fixos (min === max) não mudam; os variáveis acompanham o fator do mês.
    const expense = (b, d, wallet, category, description, min, max = min) =>
        tx(when(b, d, 8 + ((rand() * 12) | 0)), 'EXPENSE', wallet, category, description, min === max ? min : between(min * SPEND[b], max * SPEND[b]));

    for (let back = MONTHS - 1; back >= 0; back--) {
        // receitas
        tx(when(back, 5, 9), 'INCOME', 'conta', 'Salário', 'Salário', SALARY[back]);
        if (back % 3 !== 1) tx(when(back, 20, 16), 'INCOME', 'conta', 'Freelance', pick(['Projeto de site', 'Consultoria', 'Logo para cliente']), between(400, back === 4 ? 3200 : 1800));
        if (back === 5 || back === 0) tx(when(back, 27, 15), 'INCOME', 'conta', 'Freelance', 'Manutenção mensal de site', between(250, 450));
        if (back === 3) tx(when(back, 15, 10), 'INCOME', 'conta', 'Outros', 'Restituição do imposto de renda', 1340.55);
        if (back === 2) tx(when(back, 28, 10), 'INCOME', 'conta', 'Salário', 'Bônus anual', 3600);
        if (back === 4) tx(when(back, 9, 17), 'INCOME', 'conta', 'Outros', 'Venda de bicicleta usada', 900);
        if (back === 1) tx(when(back, 21, 13), 'INCOME', 'conta', 'Outros', 'Reembolso do plano de saúde', 380);

        // gastos pontuais grandes (dão os "vales" do gráfico)
        if (back === 4) expense(back, 25, 'conta', 'Lazer', 'Viagem de fim de semana', 1450);
        if (back === 3) expense(back, 11, 'conta', 'Transporte', 'IPVA', 1180);
        if (back === 2) expense(back, 17, 'conta', 'Transporte', 'Manutenção do carro', 2100);
        if (back === 1) expense(back, 26, 'conta', 'Compras', 'Smart TV', 2300);
        if (back === 0) expense(back, 2, 'conta', 'Saúde', 'Tratamento dentário', 950);

        // moradia e contas fixas
        expense(back, 8, 'conta', 'Moradia', 'Aluguel', 1600);
        expense(back, 10, 'conta', 'Moradia', 'Condomínio', 420);
        expense(back, 12, 'conta', 'Contas', 'Conta de luz', 130, 220);
        expense(back, 12, 'conta', 'Contas', 'Internet', 119.9);
        expense(back, 14, 'conta', 'Contas', 'Conta de água', 60, 85);
        expense(back, 14, 'conta', 'Contas', 'Celular', 49.9);
        expense(back, 15, 'conta', 'Assinaturas', 'Netflix', 39.9);
        expense(back, 15, 'conta', 'Assinaturas', 'Spotify', 21.9);
        expense(back, 18, 'conta', 'Educação', 'Curso de inglês', 199);
        expense(back, 16, 'conta', 'Pets', 'Ração', 110, 140);

        // dia a dia
        for (const day of [2, 9, 16, 23, 28]) if (rand() > 0.15) expense(back, day, 'conta', 'Alimentação', 'Supermercado', 90, 420);
        for (const day of [4, 11, 19, 26]) expense(back, day, 'conta', 'Alimentação', pick(['iFood', 'Restaurante', 'Pizzaria', 'Hamburgueria']), 38, 95);
        for (const day of [3, 7, 13, 17, 21, 25]) expense(back, day, 'dinheiro', 'Alimentação', pick(['Padaria', 'Café', 'Lanche']), 8, 28);
        for (const day of [3, 10, 17, 24]) expense(back, day, 'conta', 'Transporte', pick(['Uber', 'Combustível', '99']), 18, 90);
        expense(back, 6, 'conta', 'Transporte', 'Recarga do bilhete', 100);
        for (const day of [7, 14, 22]) if (rand() > 0.3) expense(back, day, 'conta', 'Lazer', pick(['Cinema', 'Bar com amigos', 'Show', 'Jogos']), 45, 220);
        for (const day of [9, 21]) if (rand() > 0.4) expense(back, day, 'conta', 'Saúde', pick(['Farmácia', 'Exame', 'Dentista']), 40, 180);
        if (back % 2 === 0) expense(back, 13, 'conta', 'Saúde', 'Consulta médica', 180);
        if (rand() > 0.35) expense(back, 22, 'conta', 'Compras', pick(['Roupas', 'Tênis', 'Livros', 'Casa e decoração']), 90, 420);
        if (rand() > 0.6) expense(back, 27, 'conta', 'Presentes', 'Presente de aniversário', 80, 220);
        if (rand() > 0.5) expense(back, 24, 'conta', 'Outros', pick(['Conserto', 'Taxa bancária', 'Chaveiro']), 25, 90);

        // transferências
        add(when(back, 6, 10), { kind: 'transfer', from: 'conta', to: 'poupanca', amount: 800 });
        add(when(back, 7, 10), { kind: 'transfer', from: 'conta', to: 'dinheiro', amount: 200 });
        if (back === 3) add(when(back, 19, 14), { kind: 'transfer', from: 'poupanca', to: 'conta', amount: 500 });
        if (back === 2) add(when(back, 25, 15), { kind: 'transfer', from: 'conta', to: 'invest', amount: 1500, revertAfterDays: 1 }); // revertida
        if (back === 1) add(when(back, 11, 15), { kind: 'transfer', from: 'conta', to: 'invest', amount: 1000 });
    }

    // metas (a data é a "simulada"; o banco é ajustado depois)
    const goal = (key, name, target, createdBack, createdDay, deadlineDays) => add(when(createdBack, createdDay, 10), { kind: 'goalCreate', key, name, target, deadlineDays });
    const dep = (key, back, day, amount, opts = {}) => add(when(back, day, 14), { kind: 'deposit', key, amount, ...opts });

    goal('notebook', 'Notebook novo', 6500, 5, 3, 60);
    dep('notebook', 5, 6, 1500); dep('notebook', 4, 6, 1500); dep('notebook', 3, 6, 1500); dep('notebook', 2, 8, 2000); // conclui (6500)

    goal('ingles', 'Curso de inglês avançado', 3000, 4, 10, 45);
    dep('ingles', 4, 12, 1000); dep('ingles', 3, 12, 1000); dep('ingles', 2, 12, 1000); // conclui (3000)

    goal('bike', 'Bicicleta elétrica', 4500, 4, 20, 120);
    dep('bike', 4, 22, 600); // cancelada: o valor volta para a carteira
    add(when(3, 10, 10), { kind: 'goalCancel', key: 'bike' });

    goal('cozinha', 'Reforma da cozinha', 9000, 5, 15, 30); // expirada (ajuste no banco)
    dep('cozinha', 5, 18, 1200); dep('cozinha', 4, 18, 800);

    goal('reserva', 'Reserva de emergência', 15000, 5, 1, 420); // em andamento, ~47%
    dep('reserva', 5, 2, 2000); dep('reserva', 4, 2, 1500); dep('reserva', 3, 2, 2000); dep('reserva', 2, 2, 1500); dep('reserva', 1, 2, 1000, { revertAfterDays: 3 }); dep('reserva', 1, 5, 1000);

    goal('japao', 'Viagem ao Japão', 12000, 3, 8, 240); // em andamento, ~35%
    dep('japao', 3, 10, 1000); dep('japao', 2, 10, 1200); dep('japao', 1, 10, 1000); dep('japao', 0, 3, 1000);

    goal('carro', 'Entrada do carro', 8000, 3, 1, 3); // em andamento, vence em 3 dias
    dep('carro', 3, 3, 1500); dep('carro', 2, 3, 1500); dep('carro', 1, 3, 1800);

    return events.sort((a, b) => a.date - b.date);
}

async function main() {
    console.log(`API: ${API}`);
    await connectDb();

    if (RESET) {
        if (!db) throw new Error('--reset precisa de acesso ao banco (SEED_DB_URL ou DB_URL).');
        // Ordem importa: transactions → categories é RESTRICT, então metas e carteiras (que levam
        // movimentos, transações e transferências em cascata) saem antes; categorias saem com o usuário.
        await db.query('BEGIN');
        try {
            const owner = '(SELECT id FROM users WHERE email = $1)';
            await db.query(`DELETE FROM goals WHERE "userId" = ${owner}`, [EMAIL]);
            await db.query(`DELETE FROM wallets WHERE "userId" = ${owner}`, [EMAIL]);
            await db.query(`DELETE FROM notifications WHERE "userId" = ${owner}`, [EMAIL]);
            const { rowCount } = await db.query('DELETE FROM users WHERE email = $1', [EMAIL]);
            await db.query('COMMIT');
            console.log(rowCount ? '✓ Usuário anterior apagado.' : '- Nenhum usuário anterior.');
        } catch (error) {
            await db.query('ROLLBACK');
            throw error;
        }
    }

    // 1. usuário
    const firstPassword = db ? 'senha-temporaria-1' : FALLBACK_PASSWORD;
    try {
        await api('POST', '/users', { name: NAME, username: USERNAME, email: EMAIL, password: firstPassword });
    } catch (error) {
        if (error.status === 409 || /EXISTS/i.test(error.message)) {
            throw new Error(`O usuário ${EMAIL} já existe. Rode com --reset para recriá-lo.`);
        }
        throw error;
    }
    await api('POST', '/auth/login', { email: EMAIL, password: firstPassword });
    await api('PATCH', '/users/me/plan', { plan: 'PRO' });
    console.log('✓ Usuário criado (plano Pro).');

    // 2. categorias e carteiras
    const categories = new Map(asList(await api('GET', '/categories'), 'categories').map((c) => [c.name, c.id]));
    for (const name of CUSTOM_CATEGORIES) if (!categories.has(name)) categories.set(name, (await api('POST', '/categories', { name })).id);
    console.log(`  categorias existentes: ${[...categories.keys()].join(', ')}`);
    const wallets = new Map();
    for (const w of WALLETS) wallets.set(w.key, { ...w, id: (await api('POST', '/wallets', { name: w.name, balance: money(w.balance) })).id });
    console.log(`✓ ${wallets.size} carteiras e ${categories.size} categorias.`);

    const walletBalance = async () => new Map(asList(await api('GET', '/wallets'), 'wallets').map((w) => [w.id, Number(w.balance)]));
    // Resolve a categoria pelo nome (pt/en, sem acento nem maiúsculas); se não existir, cria como categoria do usuário.
    const byName = new Map([...categories].map(([name, id]) => [normalize(name), id]));
    const catId = async (name) => {
        const names = [name, ...(DEFAULT_CATEGORY_ALIASES[name] ?? [])].map(normalize);
        const found = names.map((n) => byName.get(n)).find(Boolean);
        if (found) return found;
        const created = (await api('POST', '/categories', { name })).id;
        byName.set(normalize(name), created);
        return created;
    };

    // 3. linha do tempo
    const timeline = buildTimeline();
    const goals = new Map();
    const patches = { transfers: [], movements: [], goals: [] };
    let counts = { tx: 0, transfer: 0, deposit: 0 };

    for (const e of timeline) {
        if (e.kind === 'tx') {
            const ok = await attempt(`${e.description} (${e.date.toISOString().slice(0, 10)})`, async () =>
                api('POST', '/transactions', {
                    amount: money(e.amount), description: e.description, date: e.date.toISOString(),
                    type: e.type, categoryId: await catId(e.category), walletId: wallets.get(e.wallet).id,
                }),
            );
            if (ok) counts.tx++;
        } else if (e.kind === 'transfer') {
            const created = await attempt(`Transferência ${e.from}→${e.to}`, () =>
                api('POST', '/transfers', { amount: money(e.amount), sourceWalletId: wallets.get(e.from).id, destinationWalletId: wallets.get(e.to).id }),
            );
            if (!created) continue;
            counts.transfer++;
            patches.transfers.push({ id: created.id, date: e.date });
            if (e.revertAfterDays) await attempt('Reverter transferência', () => api('POST', `/transfers/${created.id}/revert`));
        } else if (e.kind === 'goalCreate') {
            const deadline = new Date(now.getTime() + e.deadlineDays * DAY).toISOString();
            const created = await attempt(`Meta ${e.name}`, () => api('POST', '/goals', { name: e.name, targetAmount: money(e.target), deadline }));
            if (created) {
                goals.set(e.key, { id: created.id, name: e.name });
                patches.goals.push({ id: created.id, date: e.date });
            }
        } else if (e.kind === 'deposit') {
            const goal = goals.get(e.key);
            if (!goal) continue;
            const balances = await walletBalance();
            const wallet = [...wallets.values()].filter((w) => (balances.get(w.id) ?? 0) >= e.amount + 50).sort((a, b) => balances.get(b.id) - balances.get(a.id))[0];
            if (!wallet) { warnings.push(`Aporte em ${goal.name}: nenhuma carteira com saldo`); continue; }
            const created = await attempt(`Aporte em ${goal.name}`, () => api('POST', `/goals/${goal.id}/deposits`, { walletId: wallet.id, amount: money(e.amount) }));
            if (!created) continue;
            counts.deposit++;
            patches.movements.push({ id: created.id, date: e.date });
            if (e.revertAfterDays) {
                await attempt(`Estorno em ${goal.name}`, () => api('POST', `/goals/${goal.id}/deposits/${created.id}/revert`));
                patches.movements.push({ revertOf: created.id, date: new Date(e.date.getTime() + e.revertAfterDays * DAY) });
            }
        } else if (e.kind === 'goalCancel') {
            const goal = goals.get(e.key);
            if (goal) await attempt(`Cancelar ${goal.name}`, () => api('DELETE', `/goals/${goal.id}`));
        }
    }
    console.log(`✓ ${counts.tx} transações, ${counts.transfer} transferências, ${counts.deposit} aportes.`);
    const expectedTx = timeline.filter((e) => e.kind === 'tx').length;
    if (counts.tx < expectedTx) console.warn(`! Só ${counts.tx} de ${expectedTx} transações foram aceitas pela API (veja os avisos).`);

    // 4. ajustes diretos no banco
    if (db) {
        await db.query('UPDATE users SET password = $1 WHERE email = $2', [(await import('bcrypt')).default.hashSync(PASSWORD, 12), EMAIL]);

        const opening = when(MONTHS - 1, 1, 9);
        for (const w of wallets.values()) {
            await db.query('UPDATE wallets SET "createdAt" = $2 WHERE id = $1', [w.id, opening]);
            await db.query(`UPDATE transactions SET date = $2, "createdAt" = $2 WHERE "walletId" = $1 AND type = 'OPENING_BALANCE'`, [w.id, opening]);
        }
        for (const t of patches.transfers) {
            await db.query('UPDATE transfers SET "createdAt" = $2 WHERE id = $1', [t.id, t.date]);
            await db.query(`UPDATE transactions SET date = $2, "createdAt" = $2 WHERE id IN (SELECT "sourceTransactionId" FROM transfers WHERE id = $1 UNION SELECT "destinationTransactionId" FROM transfers WHERE id = $1)`, [t.id, t.date]);
        }
        for (const m of patches.movements) {
            const where = m.revertOf ? '"revertedDepositId" = $1' : 'id = $1';
            await db.query(`UPDATE transactions SET date = $2, "createdAt" = $2 WHERE id IN (SELECT "transactionId" FROM goal_movements WHERE ${where})`, [m.revertOf ?? m.id, m.date]);
            await db.query(`UPDATE goal_movements SET "createdAt" = $2 WHERE ${where}`, [m.revertOf ?? m.id, m.date]);
        }
        for (const g of patches.goals) await db.query('UPDATE goals SET "createdAt" = $2 WHERE id = $1', [g.id, g.date]);

        // meta expirada: prazo já vencido (a API passa a status EXPIRED na próxima consulta)
        const cozinha = goals.get('cozinha');
        if (cozinha) await db.query('UPDATE goals SET deadline = $2 WHERE id = $1', [cozinha.id, daysAgo(20)]);
        await db.end();
        await api('GET', '/goals'); // dispara a expiração
        console.log('✓ Senha, datas antigas e meta expirada ajustadas.');
    } else {
        console.log('! Sem banco: datas de transferências/aportes ficam "agora", não há meta expirada e a senha é a de contingência.');
    }

    // 5. notificações: deixa uma lida e outra não lida
    const notifications = asList(await attempt('Notificações', () => api('GET', '/notifications')), 'notifications');
    if (notifications.length > 1) await attempt('Marcar notificação', () => api('PATCH', `/notifications/${notifications[notifications.length - 1].id}/read`));

    // 6. resumo
    const finalGoals = asList(await api('GET', '/goals'), 'goals');
    const byStatus = finalGoals.reduce((acc, g) => ((acc[g.status] = (acc[g.status] ?? 0) + 1), acc), {});
    console.log('\nMetas por situação:', byStatus);
    if (warnings.length) {
        console.log(`\n${warnings.length} aviso(s):`);
        for (const w of warnings.slice(0, 15)) console.log(' -', w);
    }
    console.log(`\nPronto. Entre com ${EMAIL} / ${db ? PASSWORD : FALLBACK_PASSWORD}`);
}

main().catch((error) => {
    console.error(`\n✗ ${error.message}`);
    process.exit(1);
});
