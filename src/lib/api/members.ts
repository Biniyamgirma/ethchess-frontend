import { apiClient } from "@/lib/api/client";
import type { AdminMemberDetails, ApiResponse, Member } from "@/types/api";

export async function getMembers() {
  const response = await apiClient.get<ApiResponse<Member[]>>("/api/members");
  return response.data.data;
}

export async function getAdminMemberDetails(id: string) {
  const response = await apiClient.get<ApiResponse<AdminMemberDetails>>(
    `/api/members/admin/${encodeURIComponent(id)}/details`,
  );
  return response.data.data;
}

export async function updateMember(id: string, input: Partial<Member>) {
  const response = await apiClient.patch<ApiResponse<Member>>(
    `/api/members/${encodeURIComponent(id)}`,
    input,
  );
  return response.data.data;
}

export async function setMemberBlocked(id: string, isBlocked: boolean) {
  const response = await apiClient.patch<ApiResponse<Member>>(
    `/api/members/${encodeURIComponent(id)}/block`,
    { is_blocked: isBlocked },
  );
  return response.data.data;
}

export async function approveOfficialMember(id: string) {
  const response = await apiClient.post<ApiResponse<Member>>(
    `/api/members/${encodeURIComponent(id)}/approve-official`,
  );
  return response.data.data;
}

export async function removeMember(id: string) {
  const response = await apiClient.delete<ApiResponse<Member>>(
    `/api/members/${encodeURIComponent(id)}`,
  );
  return response.data.data;
}

export async function resetMemberPassword(id: string, newPassword: string) {
  await apiClient.post(
    `/api/admin/members/${encodeURIComponent(id)}/reset-password`,
    { newPassword },
    { headers: { "X-CSRF-Protection": "1" } },
  );
}

export async function unlinkMemberTelegram(input: {
  memberId?: string;
  phone?: string;
}) {
  const response = await apiClient.post<{ success: true; memberId: string }>(
    "/api/admin/members/unlink-telegram",
    input,
    { headers: { "X-CSRF-Protection": "1" } },
  );
  return response.data.memberId;
}
