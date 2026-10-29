import { api } from '@/services/http/api';

const PROFILE_PATH = '/api/users/me';

export type Profile = {
  email: string;
  name?: string;
  /** Money as the API carries it, such as '300.00'. Absent when none is set. */
  defaultBudgetAmount?: string;
};

type RawRecord = Record<string, unknown>;

function toProfile(raw: RawRecord): Profile {
  const name = typeof raw.fullName === 'string' ? raw.fullName.trim() : '';
  const budget = raw.defaultBudgetAmount;

  return {
    email: String(raw.email ?? ''),
    name: name || undefined,
    defaultBudgetAmount:
      budget === null || budget === undefined ? undefined : String(budget),
  };
}

export async function getProfile(): Promise<Profile> {
  const { data } = await api.get<RawRecord>(PROFILE_PATH);

  return toProfile(data);
}

/**
 * Sets, updates or removes the default budget. The API leaves omitted fields
 * alone, so only the budget is sent, and an explicit null clears it.
 */
export async function updateDefaultBudget(
  budgetAmount: string | null,
): Promise<Profile> {
  const { data } = await api.patch<RawRecord>(PROFILE_PATH, {
    defaultBudgetAmount: budgetAmount === null ? null : Number(budgetAmount),
  });

  return toProfile(data);
}
