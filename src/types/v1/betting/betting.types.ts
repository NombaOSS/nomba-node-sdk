/**
 * @module nomba/types/v1/betting
 * @description Betting v1 validation types
 */

export type BettingProvider = {
	id: string;
	name: string;
	biller_id: string;
	lookup_id: string;
	amount?: string;
};

export type BettingProvidersResult = {
	code: string;
	description: string;
	message: string;
	data: BettingProvider[];
};

export type BettingCustomerLookupParams =
	| {
			/** Provider id from `getBettingProviders()`, e.g. `"bet9ja"`. Sent as the `providerId` query param. */
			providerId: string;
			customerId: string;
	  }
	| {
			/** @deprecated Use `providerId`. Nomba rejects a `bettingProvider` query param with 400. */
			bettingProvider: string;
			customerId: string;
	  };

export type BettingCustomerLookupResult = {
	code: string;
	/** Customer name associated with the betting account */
	data: string;
};
