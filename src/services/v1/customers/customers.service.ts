/**
 * @module nomba/customers
 * @description Nomba SDK for Node.js
 * @description Merchant customers and customer accounts resource
 * @author Nomba Financial Services
 * @version 1.0.0
 * @license MIT
 * @copyright 2026 Nomba
 * @homepage https://nomba.com
 * @support https://nomba.com/support
 * @repository https://github.com/NombaOSS/nomba-node-sdk
 * @docs https://developer.nomba.com
 * @see https://developer.nomba.com/docs/products/customers/merchant-customers
 * @see https://developer.nomba.com/docs/products/customers/customer-accounts
 */

import type { IHttpClient } from "../../../interfaces/http/IHttpClient.js";
import type { ICustomersService } from "../../../interfaces/v1/customers/ICustomersService.js";
import { paginate } from "../../../lib/paginate.js";
import { pageQuery, pathId } from "../../../lib/util.js";
import type {
	CreateCustomerParams,
	Customer,
	CustomerAccountLimit,
	CustomerAccountLimits,
	CustomerAccountProduct,
	CustomerKycHistory,
	CustomerKycResult,
	CustomerList,
	ListCustomersParams,
	SubmitCustomerKycParams,
	UpdateCustomerParams,
} from "../../../types/v1/customers/customers.types.js";

/**
 * Customers (v1): record your own customers, verify them with KYC, and give each one a customer
 * account, which is a sub-account of your business with its own limits.
 */
export class CustomersService implements ICustomersService {
	constructor(private readonly http: IHttpClient) {}

	/**
	 * `POST /v1/customers`. Creates a customer. Safe to repeat: the same `customerReference` with the
	 * same details returns the existing customer.
	 * @param params The customer to create; `customerReference` is your unique identifier for them.
	 * @returns The created customer, or the existing one when repeated.
	 * @throws {NombaError} The call failed, e.g. `customerReference` was used with different details or
	 * belongs to a closed customer (409).
	 */
	create(params: CreateCustomerParams): Promise<Customer> {
		return this.http.request("POST", "/v1/customers", {
			body: params,
			idempotencyKey: params.customerReference,
		});
	}

	/**
	 * `GET /v1/customers`. Lists customers, newest first. Closed customers are not listed.
	 * @param params Filters (`customerReference`, `email`, `phone`) and paging (`cursor`, `limit`).
	 * @returns One page of matching customers.
	 * @throws {NombaError} The call failed, e.g. `cursor` is invalid.
	 */
	list(params: ListCustomersParams = {}): Promise<CustomerList> {
		return this.http.request("GET", "/v1/customers", {
			query: pageQuery(params),
		});
	}

	/**
	 * Iterates over every matching customer, across all pages. Starts at `params.cursor` if given.
	 * @param params Filters and starting pagination options.
	 * @throws {NombaError} A page request failed.
	 */
	iterate(params: ListCustomersParams = {}): AsyncGenerator<Customer> {
		return paginate((cursor) =>
			this.list(cursor ? { ...params, cursor } : params),
		);
	}

	/**
	 * `GET /v1/customers/{customerId}`. Fetches one customer.
	 * @param customerId The `customerId` returned by `create`, not your `customerReference`.
	 * @returns The customer, including its KYC level and customer account.
	 * @throws {NombaError} The call failed, e.g. `customerId` does not exist for your business.
	 */
	async get(customerId: string): Promise<Customer> {
		return this.http.request("GET", `/v1/customers/${pathId(customerId)}`);
	}

	/**
	 * `PATCH /v1/customers/{customerId}`. Changes contact details. The name, type and verified IDs
	 * can't be changed.
	 * @param customerId The customer's ID.
	 * @param params The fields to change; one left out is kept, and an empty string clears it.
	 * @returns The updated customer.
	 * @throws {NombaError} The call failed, e.g. the customer is closing or closed.
	 */
	async update(
		customerId: string,
		params: UpdateCustomerParams,
	): Promise<Customer> {
		return this.http.request("PATCH", `/v1/customers/${pathId(customerId)}`, {
			body: params,
		});
	}

	/**
	 * `DELETE /v1/customers/{customerId}`. Closes a customer for good, expiring their virtual accounts
	 * and closing their customer account. This cannot be undone. Safe to repeat.
	 * @param customerId The customer's ID.
	 * @returns The closed customer, with `expiredVirtualAccountCount`.
	 * @throws {NombaError} The call failed, e.g. the customer account still has a balance (400).
	 */
	async close(customerId: string): Promise<Customer> {
		return this.http.request("DELETE", `/v1/customers/${pathId(customerId)}`);
	}

	/**
	 * `POST /v1/customers/{customerId}/kyc`. Verifies the customer's BVN, NIN or both while the call
	 * waits. A failed check still resolves: read each submission's `status`. Your account is charged a
	 * fee for each ID lookup that answers, including one that fails on a name or date of birth mismatch.
	 * @param customerId The customer's ID.
	 * @param params The date of birth, with the BVN, the NIN or both.
	 * @returns The customer and one submission per ID checked.
	 * @throws {NombaError} The call failed, e.g. a check is already running for this customer (409).
	 * @throws {OutcomeUnknownError} The result was lost and a fee may have been charged. Call `getKyc`
	 * before submitting again; an ID that already passed is never charged twice, but a failed one is.
	 */
	async submitKyc(
		customerId: string,
		params: SubmitCustomerKycParams,
	): Promise<CustomerKycResult> {
		return this.http.request(
			"POST",
			`/v1/customers/${pathId(customerId)}/kyc`,
			{
				body: params,
			},
		);
	}

	/**
	 * `GET /v1/customers/{customerId}/kyc`. Fetches the customer's KYC history.
	 * @param customerId The customer's ID.
	 * @returns The KYC level and every ID check made, newest first, with any fees.
	 * @throws {NombaError} The call failed, e.g. `customerId` does not exist for your business.
	 */
	async getKyc(customerId: string): Promise<CustomerKycHistory> {
		return this.http.request("GET", `/v1/customers/${pathId(customerId)}/kyc`);
	}

	/**
	 * `POST /v1/customers/{customerId}/wallet`. Creates the customer's customer account. The customer
	 * must be `ACTIVE` and on KYC `LEVEL_TWO`, and Nomba must enable Customer Accounts for your
	 * business. Safe to repeat: returns the same account.
	 * @param customerId The customer's ID.
	 * @returns The customer, with `customerAccountId` (use it as a `subAccountId`) and `accountName`.
	 * @throws {NombaError} The call failed, e.g. Customer Accounts is not enabled (403) or your tier's
	 * customer account limit was reached (422).
	 */
	async createAccount(customerId: string): Promise<Customer> {
		return this.http.request(
			"POST",
			`/v1/customers/${pathId(customerId)}/wallet`,
		);
	}

	/**
	 * `GET /v1/customers/{customerId}/wallet/limits`. Fetches the limits on a customer account.
	 * @param customerId The customer's ID.
	 * @returns One entry for `TRANSFER` and one for `VAS`.
	 * @throws {NombaError} The call failed, e.g. the customer has no customer account (404).
	 */
	async getAccountLimits(customerId: string): Promise<CustomerAccountLimit[]> {
		return this.http.request(
			"GET",
			`/v1/customers/${pathId(customerId)}/wallet/limits`,
		);
	}

	/**
	 * `PUT /v1/customers/{customerId}/wallet/limits/{product}`. Replaces the limits for one product.
	 * Lowering a limit applies at once; raising one, removing one or switching the product back on takes
	 * effect 24 hours later, and repeating a raise restarts that wait.
	 * @param customerId The customer's ID.
	 * @param product `TRANSFER` or `VAS`.
	 * @param limits The limits to set, in naira. One left out is no limit, not "unchanged".
	 * @returns The limits now set and in force.
	 * @throws {NombaError} The call failed, e.g. a limit is above your business's own (400).
	 */
	async setAccountLimits(
		customerId: string,
		product: CustomerAccountProduct,
		limits: CustomerAccountLimits,
	): Promise<CustomerAccountLimit> {
		return this.http.request(
			"PUT",
			`/v1/customers/${pathId(customerId)}/wallet/limits/${pathId(product)}`,
			{ body: limits },
		);
	}

	/**
	 * `DELETE /v1/customers/{customerId}/wallet/limits/{product}`. Removes your limits for one product,
	 * so only your business's limits apply. This counts as a raise, so it takes effect 24 hours later
	 * when limits are in force.
	 * @param customerId The customer's ID.
	 * @param product `TRANSFER` or `VAS`.
	 * @returns The pending change, or `undefined` when the limits were removed at once.
	 * @throws {NombaError} The call failed, e.g. the customer has no customer account (404).
	 */
	async removeAccountLimits(
		customerId: string,
		product: CustomerAccountProduct,
	): Promise<CustomerAccountLimit | undefined> {
		return this.http.request(
			"DELETE",
			`/v1/customers/${pathId(customerId)}/wallet/limits/${pathId(product)}`,
		);
	}
}
