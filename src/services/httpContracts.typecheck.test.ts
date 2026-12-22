import { describe, expect, it } from 'vitest';
import type { components } from '../../contracts/http/schema';
import type { fetchProfile, updateProfileName } from './accountService';
import type { refreshSession } from './apiService';
import type { signIn, signInWithGoogle, signUpWithGoogle } from './authService';
import type { createCheckout, fetchBillingCatalog, fetchSubscription } from './billingService';
import type { fetchMyPlan, fetchPlans } from './planService';

type AssertEqual<Actual, Expected> =
  (<T>() => T extends Actual ? 1 : 2) extends <T>() => T extends Expected ? 1 : 2 ? true : false;

type Schemas = components['schemas'];

type ProfileReturn = Awaited<ReturnType<typeof fetchProfile>>;
type UpdateProfileReturn = Awaited<ReturnType<typeof updateProfileName>>;
type LoginReturn = Awaited<ReturnType<typeof signIn>>;
type PlansReturn = Awaited<ReturnType<typeof fetchPlans>>;
type MyPlanReturn = Awaited<ReturnType<typeof fetchMyPlan>>;
type CatalogReturn = Awaited<ReturnType<typeof fetchBillingCatalog>>;
type SubscriptionReturn = Awaited<ReturnType<typeof fetchSubscription>>;
type CheckoutReturn = Awaited<ReturnType<typeof createCheckout>>;

const checks: {
  profile: AssertEqual<ProfileReturn, Schemas['UserProfile']>;
  updateProfile: AssertEqual<UpdateProfileReturn, Schemas['UserProfile']>;
  profileIdIsString: AssertEqual<ProfileReturn['id'], string>;
  login: AssertEqual<LoginReturn['token'], Schemas['LoginResponse']['token']>;
  googleSignIn: AssertEqual<Awaited<ReturnType<typeof signInWithGoogle>>, LoginReturn>;
  googleSignUp: AssertEqual<Awaited<ReturnType<typeof signUpWithGoogle>>, LoginReturn>;
  refreshedToken: AssertEqual<Awaited<ReturnType<typeof refreshSession>>, Schemas['RefreshedToken']['access']>;
  loginMessage: AssertEqual<LoginReturn['msg'], Schemas['LoginResponse']['msg'] | undefined>;
  plans: AssertEqual<PlansReturn, Schemas['Plan'][]>;
  planPriceIsNumber: AssertEqual<PlansReturn[number]['monthly_price_usd'], number>;
  myPlan: AssertEqual<MyPlanReturn, Schemas['MyPlanResponse']>;
  catalog: AssertEqual<CatalogReturn, Schemas['CatalogEntry'][]>;
  subscription: AssertEqual<SubscriptionReturn, Schemas['SubscriptionState']>;
  checkout: AssertEqual<CheckoutReturn, Schemas['CheckoutConfigResponse']>;
} = {
  profile: true,
  updateProfile: true,
  profileIdIsString: true,
  login: true,
  googleSignIn: true,
  googleSignUp: true,
  refreshedToken: true,
  loginMessage: true,
  plans: true,
  planPriceIsNumber: true,
  myPlan: true,
  catalog: true,
  subscription: true,
  checkout: true,
};

// Negative compile-time guards: numeric profile IDs and string prices must not typecheck.
// @ts-expect-error UserProfile.id is a UUID string, never a number
const invalidNumericProfileId: ProfileReturn['id'] = 17;
// @ts-expect-error Plan.monthly_price_usd is a JSON number, never a string
const invalidStringPlanPrice: PlansReturn[number]['monthly_price_usd'] = '5.00';

describe('OpenAPI JSDoc contract type alignment', () => {
  it('aligns service return types with contracts/http/schema.d.ts', () => {
    expect(Object.values(checks).every(Boolean)).toBe(true);
    expect(invalidNumericProfileId).toBe(17);
    expect(invalidStringPlanPrice).toBe('5.00');
  });
});
