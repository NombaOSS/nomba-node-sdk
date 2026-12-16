/**
 * @module nomba/interfaces/customers
 * @description Customers service contract
 */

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

export interface ICustomersService {
	/**
	 * `POST /v1/customers`. Safe to repeat with the same `customerReference` and details.
	 * @param params The customer to create.
	 * @returns The created customer, or the existing one when repeated.
	 * @throws {NombaError} The creation was rejected, e.g. the reference is taken (409).
	 */
	create(params: CreateCustomerParams): Promise<Customer>;
	/**
	 * `GET /v1/customers`. Newest first; closed customers are not listed.
	 * @param params Filters and paging (`cursor`, `limit`).
	 * @returns One page of customers.
	 * @throws {NombaError} The request was rejected.
	 */
	list(params?: ListCustomersParams): Promise<CustomerList>;
	/**
	 * Every matching customer, across all pages. Starts at `params.cursor` if given.
	 * @param params Filters, starting cursor and page size.
	 * @throws {NombaError} A page request was rejected.
	 */
	iterate(params?: ListCustomersParams): AsyncGenerator<Customer>;
	/**
	 * `GET /v1/customers/{customerId}`.
	 * @param customerId The `customerId` returned by `create`.
	 * @returns The customer, with its KYC level and customer account.
	 * @throws {NombaError} No matching customer, or the request was rejected.
	 */
	get(customerId: string): Promise<Customer>;
	/**
	 * `PATCH /v1/customers/{customerId}`. Only `email` and `phone` can change.
	 * @param customerId The customer's ID.
	 * @param params The contact details to change.
	 * @returns The updated customer.
	 * @throws {NombaError} The update was rejected, e.g. the customer is closing or closed.
	 */
	update(customerId: string, params: UpdateCustomerParams): Promise<Customer>;
	/**
	 * `DELETE /v1/customers/{customerId}`. Closes the customer for good. Safe to repeat.
	 * @param customerId The customer's ID.
	 * @returns The closed customer, with `expiredVirtualAccountCount`.
	 * @throws {NombaError} The close was refused, e.g. the customer account has a balance (400).
	 */
	close(customerId: string): Promise<Customer>;
	/**
	 * `POST /v1/customers/{customerId}/kyc`. Charges a fee per ID looked up. A failed check still resolves.
	 * @param customerId The customer's ID.
	 * @param params The date of birth, with the BVN, the NIN or both.
	 * @returns The customer and one submission per ID checked.
	 * @throws {NombaError} The submission was rejected.
	 * @throws {OutcomeUnknownError} The result was lost; call `getKyc` before submitting again.
	 */
	submitKyc(
		customerId: string,
		params: SubmitCustomerKycParams,
	): Promise<CustomerKycResult>;
	/**
	 * `GET /v1/customers/{customerId}/kyc`.
	 * @param customerId The customer's ID.
	 * @returns The KYC level and every ID check made, with fees.
	 * @throws {NombaError} No matching customer, or the request was rejected.
	 */
	getKyc(customerId: string): Promise<CustomerKycHistory>;
	/**
	 * `POST /v1/customers/{customerId}/wallet`. Needs KYC `LEVEL_TWO`. Safe to repeat.
	 * @param customerId The customer's ID.
	 * @returns The customer, with `customerAccountId` and `accountName`.
	 * @throws {NombaError} The creation was rejected, e.g. a tier limit was reached (422).
	 */
	createAccount(customerId: string): Promise<Customer>;
	/**
	 * `GET /v1/customers/{customerId}/wallet/limits`.
	 * @param customerId The customer's ID.
	 * @returns The limits for `TRANSFER` and `VAS`.
	 * @throws {NombaError} The customer has no customer account (404), or the request was rejected.
	 */
	getAccountLimits(customerId: string): Promise<CustomerAccountLimit[]>;
	/**
	 * `PUT /v1/customers/{customerId}/wallet/limits/{product}`. Replaces what was set before.
	 * @param customerId The customer's ID.
	 * @param product `TRANSFER` or `VAS`.
	 * @param limits The limits to set; one left out is no limit.
	 * @returns The limits now set and in force.
	 * @throws {NombaError} The limits were rejected, e.g. one is above your business's limit (400).
	 */
	setAccountLimits(
		customerId: string,
		product: CustomerAccountProduct,
		limits: CustomerAccountLimits,
	): Promise<CustomerAccountLimit>;
	/**
	 * `DELETE /v1/customers/{customerId}/wallet/limits/{product}`.
	 * @param customerId The customer's ID.
	 * @param product `TRANSFER` or `VAS`.
	 * @returns The pending change, or `undefined` when the limits were removed at once.
	 * @throws {NombaError} The request was rejected.
	 */
	removeAccountLimits(
		customerId: string,
		product: CustomerAccountProduct,
	): Promise<CustomerAccountLimit | undefined>;
}
