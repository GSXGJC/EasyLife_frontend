import { computed, ref, watch } from 'vue'
import { getUserPublicInfo } from '@/api/user.js'
import { getMyVideos } from '@/api/video.js'
import { getLikedVideos, getCollectedVideos, getCoinedVideos } from '@/api/interaction.js'
import { useAuth } from '@/composables/useAuth.js'

// 服务端只提供资料查询，本机编辑只在「我的」页生效，绝不覆盖公开资料。
const editable = ['avatar', 'sex', 'birthday', 'school', 'personalIntroduction']

function localChanges(key) {
  try {
    const saved = JSON.parse(localStorage.getItem(key))
    return Object.fromEntries(editable.filter(k => saved?.[k] != null).map(k => [k, saved[k]]))
  } catch {
    return {}
  }
}

export function useProfile(publicId) {
  const { myUserId } = useAuth()
  const isMine = computed(() => !publicId.value)
  const targetId = computed(() => publicId.value || myUserId.value)
  const storageKey = computed(() => `easylive-profile:${myUserId.value}`)
  const remote = ref({})
  const changes = ref({})
  const profile = computed(() => ({ ...remote.value, ...changes.value }))
  const hasChanges = computed(() => Object.keys(changes.value).length > 0)
  const profileLoading = ref(false)
  const profileError = ref('')
  const myVideos = ref([])
  const likedVideos = ref([])
  const collectedVideos = ref([])
  const coinedVideos = ref([])
  const loading = ref(false)
  const loadFailed = ref(false)

  function updateProfile(form) {
    if (!isMine.value || !myUserId.value) return
    const diff = {}
    for (const key of editable) {
      if (form && form[key] !== (remote.value[key] ?? (key === 'sex' ? 2 : ''))) {
        diff[key] = form[key]
      }
    }
    if (Object.keys(diff).length) localStorage.setItem(storageKey.value, JSON.stringify(diff))
    else localStorage.removeItem(storageKey.value)
    changes.value = diff
  }

  // 路由或登录账号变化后，旧请求即使更晚返回也不能覆盖当前用户。
  let version = 0
  async function loadProfile() {
    const current = version
    profileLoading.value = true
    profileError.value = ''
    try {
      const info = await getUserPublicInfo(targetId.value)
      if (current === version) remote.value = info
    } catch (e) {
      if (current === version) profileError.value = e.message || '资料加载失败'
    } finally {
      if (current === version) profileLoading.value = false
    }
  }

  async function loadProfileVideos() {
    if (!isMine.value || !myUserId.value) return
    const current = version
    loading.value = true
    loadFailed.value = false
    try {
      const lists = await Promise.all([
        getMyVideos(), getLikedVideos(), getCollectedVideos(), getCoinedVideos()
      ])
      if (current === version) {
        [myVideos.value, likedVideos.value, collectedVideos.value, coinedVideos.value] = lists
      }
    } catch {
      if (current === version) loadFailed.value = true
    } finally {
      if (current === version) loading.value = false
    }
  }

  // 仅在有投稿压制时刷新这一份列表。切账号或离开页面时停止轮询。
  watch(myVideos, (videos, previous, onCleanup) => {
    if (!videos.some(video => video.status === 1)) return
    let active = true
    let timer = setTimeout(refresh, 5000)
    async function refresh() {
      try {
        const updated = await getMyVideos()
        if (active) myVideos.value = updated
      } catch {
        if (active) timer = setTimeout(refresh, 10000)
      }
    }
    onCleanup(() => {
      active = false
      clearTimeout(timer)
    })
  })

  watch([targetId, isMine], () => {
    version++
    remote.value = {}
    changes.value = isMine.value && myUserId.value ? localChanges(storageKey.value) : {}
    myVideos.value = []
    likedVideos.value = []
    collectedVideos.value = []
    coinedVideos.value = []
    if (targetId.value) loadProfile()
    if (isMine.value && myUserId.value) loadProfileVideos()
  }, { immediate: true })

  return {
    isMine, profile, profileLoading, profileError, loadProfile, updateProfile, hasChanges,
    myVideos, likedVideos, collectedVideos, coinedVideos, loading, loadFailed, loadProfileVideos
  }
}
