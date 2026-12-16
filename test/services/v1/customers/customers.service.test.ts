import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { Nomba, OutcomeUnknownError } from "../../../../src/index.js";

const tokenData = {
	businessId: "biz",
	access_token: "at1",
	refresh_token: "rt1",
	expiresAt: new Date(Date.now() + 30 * 60_000).toISOString(),
};
const ok = (data?: unknown) =>
	new Response(JSON.stringify({ code: "00", description: "SUCCESS", data }), {
		status: 200,
	});
const fail = (status: number, description: string) =>
	new Response(JSON.stringify({ code: String(status), description }), {
		status,
	});

let fetchMock: ReturnType<typeof vi.fn>;
let nomba: Nomba;
beforeEach(() => {
	fetchMock = vi.fn().mockResolvedValueOnce(ok(tokenData)); // token issue
	vi.stubGlobal("fetch", fetchMock);
	nomba = new Nomba({
		clientId: "cid",
		clientSecret: "secret",
		accountId: "acc-1",
		retryDelayMs: 0,
	});
});
afterEach(() => vi.unstubAllGlobals());

/** The n-th API call made after the token issue. */
const apiCall = (n = 0) => {
	const [url, init] = fetchMock.mock.calls[n + 1] as [string, RequestInit];
	return {
		url,
		method: init.method,
		body: init.body ? JSON.parse(init.body as string) : undefined,
	};
};
const apiCallCount = () => fetchMock.mock.calls.length - 1;

const BASE = "https://api.nomba.com/v1/customers";
const ID = "3f0b6a52-8a1e-4f0e-9a43-1c2d5e7f9b10";

// The create response in docs/products/customers/merchant-customers.
const customer = {
	customerId: ID,
	customerAccountId: null,
	customerReference: "cust-10293",
	email: "ada.obi@example.com",
	phone: "08012345678",
	customerName: "Ada Grace Obi",
	customerType: "INDIVIDUAL" as const,
	kycLevel: "LEVEL_ZERO",
	validationStatus: "PENDING",
	lifecycleStatus: "ACTIVE",
	createdAt: "2026-12-16T10:15:30",
	updatedAt: "2026-12-16T10:15:30",
};
const createParams = {
	customerReference: "cust-10293",
	customerName: "Ada Grace Obi",
	email: "ada.obi@example.com",
	phone: "08012345678",
	customerType: "INDIVIDUAL" as const,
};
const kyc = {
	dateOfBirth: "1994-03-21",
	bvn: "22212345678",
	nin: "12345678901",
};
const limits = {
	perTransactionLimit: 50000,
	dailyLimit: 200000,
	monthlyLimit: 2000000,
	velocityPerHour: 10,
	enabled: true,
};

test("create posts the params and returns the customer", async () => {
	fetchMock.mockResolvedValueOnce(ok(customer));
	expect(await nomba.customers.create(createParams)).toEqual(customer);
	expect(apiCall()).toEqual({ url: BASE, method: "POST", body: createParams });
});

test("create tracks customerReference, so a lost response says what to repeat", async () => {
	fetchMock.mockRejectedValueOnce(new TypeError("fetch failed"));
	await expect(nomba.customers.create(createParams)).rejects.toMatchObject({
		name: "OutcomeUnknownError",
		idempotencyKey: "cust-10293",
	});
});

test("list sends filters and paging as the query, and drops an empty cursor", async () => {
	const page = { results: [customer], cursor: null };
	fetchMock.mockImplementation(async () => ok(page));
	expect(
		await nomba.customers.list({
			email: "ada+1@example.com",
			limit: 100,
			cursor: "c1",
		}),
	).toEqual(page);
	expect(apiCall(0)).toEqual({
		url: `${BASE}?email=ada%2B1%40example.com&limit=100&cursor=c1`,
		method: "GET",
		body: undefined,
	});
	await nomba.customers.list({ cursor: "" });
	expect(apiCall(1).url).toBe(BASE);
	await nomba.customers.list();
	expect(apiCall(2).url).toBe(BASE);
});

// The reference says cursor is null on the last page; the guide says it is absent.
test.each([
	["null", { cursor: null }],
	["absent", {}],
])("iterate keeps the filters and stops when cursor is %s", async (_, end) => {
	fetchMock
		.mockResolvedValueOnce(ok({ results: [{ customerId: "a" }], cursor: "c2" }))
		.mockResolvedValueOnce(ok({ results: [{ customerId: "b" }], ...end }));
	const ids: string[] = [];
	for await (const c of nomba.customers.iterate({ phone: "0801", limit: 1 }))
		ids.push(c.customerId);
	expect(ids).toEqual(["a", "b"]);
	expect(apiCall(0).url).toBe(`${BASE}?phone=0801&limit=1`);
	expect(apiCall(1).url).toBe(`${BASE}?phone=0801&limit=1&cursor=c2`);
	expect(apiCallCount()).toBe(2);
});

test("each customer endpoint uses its documented method, path and body", async () => {
	fetchMock.mockImplementation(async () => ok({}));
	const c = nomba.customers;
	await c.get("id 1");
	await c.update(ID, { email: "", phone: "08039876543" });
	await c.close(ID);
	await c.submitKyc(ID, kyc);
	await c.getKyc(ID);
	await c.createAccount(ID);
	await c.getAccountLimits(ID);
	await c.setAccountLimits(ID, "TRANSFER", limits);
	await c.removeAccountLimits(ID, "VAS");
	const calls = Array.from({ length: apiCallCount() }, (_, n) => apiCall(n));
	const none = undefined;
	expect(calls).toEqual([
		{ method: "GET", url: `${BASE}/id%201`, body: none },
		{
			method: "PATCH",
			url: `${BASE}/${ID}`,
			body: { email: "", phone: "08039876543" },
		},
		{ method: "DELETE", url: `${BASE}/${ID}`, body: none },
		{ method: "POST", url: `${BASE}/${ID}/kyc`, body: kyc },
		{ method: "GET", url: `${BASE}/${ID}/kyc`, body: none },
		{ method: "POST", url: `${BASE}/${ID}/wallet`, body: none },
		{ method: "GET", url: `${BASE}/${ID}/wallet/limits`, body: none },
		{
			method: "PUT",
			url: `${BASE}/${ID}/wallet/limits/TRANSFER`,
			body: limits,
		},
		{ method: "DELETE", url: `${BASE}/${ID}/wallet/limits/VAS`, body: none },
	]);
});

test.each(["", ".", ".."])(
	"ids that would change the endpoint are rejected before any call: %j",
	async (bad) => {
		const c = nomba.customers;
		const calls = [
			() => c.get(bad),
			() => c.update(bad, {}),
			() => c.close(bad),
			() => c.submitKyc(bad, kyc),
			() => c.getKyc(bad),
			() => c.createAccount(bad),
			() => c.getAccountLimits(bad),
			() => c.setAccountLimits(bad, "VAS", {}),
			() => c.removeAccountLimits(bad, "VAS"),
			() => c.setAccountLimits(ID, bad as "VAS", {}),
			() => c.removeAccountLimits(ID, bad as "VAS"),
		];
		for (const call of calls)
			await expect(call()).rejects.toThrow("Invalid id");
		expect(fetchMock).not.toHaveBeenCalled();
	},
);

test("a failed KYC check resolves with the submission's failureCode, it does not throw", async () => {
	const result = {
		customer: { ...customer, kycLevel: "LEVEL_ONE" },
		requestRef: "8c1f9d3e-2b7a-4c55-9e0d-6a4b3f2e1d90",
		submissions: [
			{ idType: "BVN", status: "PASSED" },
			{ idType: "NIN", status: "FAILED", failureCode: "NAME_MISMATCH" },
		],
		message: "BVN verified. NIN failed.",
	};
	fetchMock.mockResolvedValueOnce(ok(result));
	expect(await nomba.customers.submitKyc(ID, kyc)).toEqual(result);
});

test.each([500, 503])(
	"submitKyc charges a fee, so a %i is sent once and reported as unknown",
	async (status) => {
		fetchMock.mockResolvedValueOnce(fail(status, "Service is unavailable"));
		const err = await nomba.customers.submitKyc(ID, kyc).catch((e) => e);
		expect(err).toBeInstanceOf(OutcomeUnknownError);
		expect(apiCallCount()).toBe(1);
		expect(`${err} ${JSON.stringify(err)}`).not.toMatch(
			new RegExp(`${kyc.bvn}|${kyc.nin}|${kyc.dateOfBirth}`),
		);
	},
);

test("removeAccountLimits returns the pending change, or undefined when data is left out", async () => {
	const pending = {
		product: "TRANSFER",
		inForce: limits,
		raiseTakesEffectAt: "2026-12-11T09:30:12.418503Z",
	};
	fetchMock.mockResolvedValueOnce(ok(pending)).mockResolvedValueOnce(ok());
	expect(await nomba.customers.removeAccountLimits(ID, "TRANSFER")).toEqual(
		pending,
	);
	expect(
		await nomba.customers.removeAccountLimits(ID, "TRANSFER"),
	).toBeUndefined();
});

// Every 409 the Customers docs list. None may be mistaken for "still processing" (OutcomeUnknownError):
// they all mean the request was refused.
test.each([
	"customerReference was already used with different details",
	"customerReference belongs to a closed customer. Use a new reference",
	"bvn is already used by another customer",
	"nin is already used by another customer",
	"A KYC submission is already running for this customer",
	"Another change to this customer is in progress. Please try again",
	"Other customer accounts are being created. Please try again",
])("a documented 409 is a definite NombaError, sent once: %s", async (text) => {
	fetchMock.mockResolvedValueOnce(fail(409, text));
	await expect(nomba.customers.createAccount(ID)).rejects.toMatchObject({
		name: "NombaError",
		status: 409,
		code: "409",
		description: text,
	});
	expect(apiCallCount()).toBe(1);
});

test("setAccountLimits sends null and {} as given: both mean 'no limit', not 'unchanged'", async () => {
	fetchMock.mockImplementation(async () => ok({ product: "VAS" }));
	await nomba.customers.setAccountLimits(ID, "VAS", { dailyLimit: null });
	await nomba.customers.setAccountLimits(ID, "VAS", {});
	expect(apiCall(0).body).toEqual({ dailyLimit: null });
	expect(apiCall(1).body).toEqual({});
});

test("createAccount sends no body and no Content-Type, as documented", async () => {
	fetchMock.mockResolvedValueOnce(ok(customer));
	await nomba.customers.createAccount(ID);
	const init = fetchMock.mock.calls[1]?.[1] as RequestInit;
	expect(init.body).toBeUndefined();
	expect(init.headers).not.toHaveProperty("Content-Type");
});

test("hooks never see the email or phone a list is filtered by", async () => {
	const paths: string[] = [];
	const client = new Nomba({
		clientId: "cid",
		clientSecret: "secret",
		accountId: "acc-1",
		onRequest: ({ path }) => paths.push(path),
		onResponse: ({ path }) => paths.push(path),
	});
	fetchMock.mockResolvedValueOnce(ok({ results: [], cursor: null }));
	await client.customers.list({ email: "ada@example.com", phone: "0801" });
	expect(paths.slice(-2)).toEqual(["/v1/customers", "/v1/customers"]);
});

test("createAccount's 422 carries the documented tier limit in err.data", async () => {
	const data = {
		errorCode: "customer_account_limit_exceeded",
		product: "customer_accounts",
		tier: "STARTER",
		limit: 50,
		used: 50,
	};
	const description =
		"Limit of 50 active customer accounts on the Starter tier reached.";
	fetchMock.mockResolvedValueOnce(
		new Response(JSON.stringify({ code: "422", description, data }), {
			status: 422,
		}),
	);
	await expect(nomba.customers.createAccount(ID)).rejects.toMatchObject({
		name: "NombaError",
		status: 422,
		code: "422",
		description,
		data,
	});
});
