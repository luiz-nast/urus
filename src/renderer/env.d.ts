/// <reference types="vite/client" />
import type { UrusApi } from '../shared/api'

declare global {
  interface Window {
    urus: UrusApi
  }
}
