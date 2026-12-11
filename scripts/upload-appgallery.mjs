import { createHash } from 'node:crypto'
import { openAsBlob } from 'node:fs'
import { basename } from 'node:path'

const api = 'https://connect-api.cloud.huawei.com/api/'
const clientId = process.env.HUAWEI_CLIENT_ID
const secret = process.env.HUAWEI_CLIENT_SECRET
const appId = process.env.OHOS_APP_ID

async function apiRequest (path, method, headers, body) {
  const response = await fetch(api + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
    redirect: 'error'
  })
  const operation = path.split('?')[0]
  if (!response.ok) throw new Error(operation + ' returned HTTP ' + response.status)
  const data = await response.json()
  if (data.ret && Number(data.ret.code) !== 0) {
    throw new Error(operation + ' returned Huawei error ' + data.ret.code)
  }
  return data
}

async function upload (path) {
  if (!clientId || !secret || !appId) throw new Error('Missing AppGallery API credentials or app ID')
  const file = await openAsBlob(path)
  const fileName = basename(path)
  const hash = createHash('sha256')
  for await (const chunk of file.stream()) hash.update(chunk)

  const token = await apiRequest('oauth2/v1/token', 'POST', {}, {
    grant_type: 'client_credentials', client_id: clientId, client_secret: secret
  })
  if (!token.access_token) throw new Error('Huawei did not return an access token')
  const headers = { client_id: clientId, Authorization: 'Bearer ' + token.access_token }
  const params = new URLSearchParams({ appId, fileName, contentLength: String(file.size), sha256: hash.digest('hex') })
  const { urlInfo } = await apiRequest('publish/v2/upload-url/for-obs?' + params, 'GET', headers)
  if (!urlInfo?.objectId || urlInfo.method !== 'PUT' || new URL(urlInfo.url).protocol !== 'https:') {
    throw new Error('Huawei returned incomplete upload instructions')
  }
  const response = await fetch(urlInfo.url, {
    method: 'PUT', headers: urlInfo.headers, body: file, redirect: 'error'
  })
  if (response.status !== 200) throw new Error('Package upload returned HTTP ' + response.status)

  const result = await apiRequest('publish/v3/app-package-info?' + new URLSearchParams({ appId }), 'PUT', headers, {
    fileName, objectId: urlInfo.objectId
  })
  if (Number(result.ret?.code) !== 0) throw new Error('Huawei did not confirm package attachment')
  console.log('AppGallery Connect accepted ' + fileName)
}

await upload(process.argv[2])
