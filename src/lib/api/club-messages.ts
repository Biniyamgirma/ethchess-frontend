import { apiClient } from "@/lib/api/client";
import type { ApiResponse, ClubMessageBroadcast } from "@/types/api";

export interface ClubMessageFilters {
  district?: number[];
  gender?: ("male" | "female")[];
  joinedFrom?: string;
  joinedTo?: string;
  ratingType?: "rapid" | "blitz" | "bullet" | "daily";
  minRating?: number;
  maxRating?: number;
  servicePremium?: boolean;
  chessComPremium?: "premium" | "non-premium" | "all";
  chessComStatus?: "premium" | "basic" | "staff" | "mod";
  lastOnlineFrom?: string;
  lastOnlineTo?: string;
  activeLastDays?: number;
  lastPlayedMode?: "rapid" | "blitz" | "bullet" | "daily";
  lastPlayedFrom?: string;
  lastPlayedTo?: string;
  chessComJoinedFrom?: string;
  chessComJoinedTo?: string;
  minFollowers?: number;
  maxFollowers?: number;
}

export interface ActiveDistrict {
  id: number;
  name: string | null;
}

export async function getClubMessageRecipientCount() {
  const response = await apiClient.get<
    ApiResponse<{ recipient_count: number }>
  >("/api/club-messages/recipient-count");
  return response.data.data.recipient_count;
}

export async function getActiveClubMessageDistricts() {
  const response = await apiClient.get<ApiResponse<ActiveDistrict[]>>(
    "/api/lookups/district/active",
  );
  return response.data.data;
}

export async function previewClubMessageRecipients(filters: ClubMessageFilters) {
  const response = await apiClient.post<
    ApiResponse<{ recipient_count: number; preview_token: string }>
  >("/api/club-messages/preview", { filters });
  return response.data.data;
}

export async function getClubMessageBroadcasts() {
  const response = await apiClient.get<ApiResponse<ClubMessageBroadcast[]>>(
    "/api/club-messages",
  );
  return response.data.data;
}

export async function resumeClubMessageBroadcast(id: number) {
  const response = await apiClient.post<
    ApiResponse<{
      id: number;
      status: string;
      total_recipients: number;
      success_count: number;
      failure_count: number;
    }>
  >(`/api/club-messages/${id}/resume`);
  return response.data.data;
}

export async function broadcastClubMessage(input: {
  content: string;
  previewToken: string;
  image: File | null;
}) {
  const formData = new FormData();
  formData.append("content", input.content);
  formData.append("previewToken", input.previewToken);
  if (input.image) formData.append("image", input.image);

  const response = await apiClient.post<
    ApiResponse<{
      id: number;
      status: string;
      recipient_count: number;
    }>
  >("/api/club-messages/broadcast", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return response.data.data;
}
