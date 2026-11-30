import { getDownloadURL, ref, uploadBytes } from 'firebase/storage'
import { storage } from '../lib/firebase'

export interface UploadedReferenceImage {
  storagePath: string
  imageUrl: string
}

export function isStorageAvailable(): boolean {
  return storage !== null
}

export async function uploadReferenceImage(
  uid: string,
  itemId: string,
  file: File,
): Promise<UploadedReferenceImage> {
  if (!storage) {
    throw new Error('Firebase Storage is not enabled.')
  }

  const storagePath = `users/${uid}/references/${itemId}/source`
  const storageRef = ref(storage, storagePath)
  await uploadBytes(storageRef, file, {
    contentType: file.type || 'image/jpeg',
  })
  const imageUrl = await getDownloadURL(storageRef)

  return { storagePath, imageUrl }
}
