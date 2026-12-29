import { request } from '@/api/http.js'

export async function getUserPublicInfo(userId) {
  const query = new URLSearchParams({ userId })
  const { data } = await request(`/user/getUserPublicInfo?${query}`)
  return data
}
