import { apiClient } from "@/lib/api/client";
import type { ApiResponse } from "@/types/api";

export interface UserSearchResult {
  id: string;
  fullName: string;
  username: string | null;
  country: string | null;
  isPremium: boolean;
  maskedPhone: string | null;
  hasTelegram: boolean;
}

export async function searchUsers(
  query: string,
  signal: AbortSignal,
): Promise<UserSearchResult[]> {
  const response = await apiClient.get<ApiResponse<UserSearchResult[]>>(
    "/api/users/search",
    { params: { q: query, limit: 8 }, signal },
  );
  return response.data.data;
}
