import { apiClient } from "@/lib/api/client";
import type { ApiResponse } from "@/types/api";

export async function sendMessageToUser(input: {
  userId: string;
  text: string;
}) {
  const response = await apiClient.post<
    ApiResponse<{ userId: string }>
  >("/api/messages/send-one", input);
  return response.data.data;
}
