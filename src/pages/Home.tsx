import {useCallback, useEffect, useRef, useState} from 'react'

type SliceResult = {
    id: number
    url: string
    width: number
    height: number
}

const SLICE_COUNT = 4

function Home() {
    const inputRef = useRef<HTMLInputElement | null>(null)
    const resultsRef = useRef<HTMLDivElement | null>(null)
    const [isDragActive, setIsDragActive] = useState(false)
    const [sourceUrl, setSourceUrl] = useState<string | null>(null)
    const [sourceName, setSourceName] = useState<string | null>(null)
    const [slices, setSlices] = useState<SliceResult[]>([])
    const [errorMessage, setErrorMessage] = useState<string | null>(null)

    const sliceCountLabel = `${SLICE_COUNT} vertical slices`

    const revokeUrls = useCallback((urls: string[]) => {
        urls.forEach((url) => URL.revokeObjectURL(url))
    }, [])

    const clearAll = useCallback(() => {
        if (sourceUrl) {
            URL.revokeObjectURL(sourceUrl)
        }
        revokeUrls(slices.map((slice) => slice.url))
        setSourceUrl(null)
        setSourceName(null)
        setSlices([])
        setErrorMessage(null)
    }, [revokeUrls, slices, sourceUrl])

    useEffect(() => {
        return () => {
            if (sourceUrl) {
                URL.revokeObjectURL(sourceUrl)
            }
            revokeUrls(slices.map((slice) => slice.url))
        }
    }, [revokeUrls, slices, sourceUrl])

    useEffect(() => {
        if (slices.length === 0) {
            return
        }
        resultsRef.current?.scrollIntoView({behavior: 'smooth', block: 'start'})
    }, [slices.length])

    useEffect(() => {
        const handleWindowDrop = (event: DragEvent) => {
            event.preventDefault()
            setIsDragActive(false)
        }
        const handleWindowDrag = (event: DragEvent) => {
            event.preventDefault()
        }
        window.addEventListener('drop', handleWindowDrop)
        window.addEventListener('dragover', handleWindowDrag)
        return () => {
            window.removeEventListener('drop', handleWindowDrop)
            window.removeEventListener('dragover', handleWindowDrag)
        }
    }, [])

    const createSlices = useCallback(
        async (file: File, previewUrl: string) => {
            const image = new Image()
            image.src = previewUrl
            await image.decode()

            const width = image.naturalWidth
            const height = image.naturalHeight
            const sliceHeight = height / SLICE_COUNT
            const results: SliceResult[] = []

            for (let index = 0; index < SLICE_COUNT; index += 1) {
                const canvas = document.createElement('canvas')
                const targetHeight = Math.max(1, Math.round(sliceHeight))
                canvas.width = width
                canvas.height = targetHeight
                const context = canvas.getContext('2d')

                if (!context) {
                    continue
                }

                context.drawImage(
                    image,
                    0,
                    sliceHeight * index,
                    width,
                    sliceHeight,
                    0,
                    0,
                    width,
                    targetHeight
                )

                const blob = await new Promise<Blob>((resolve, reject) => {
                    canvas.toBlob((value) => {
                        if (!value) {
                            reject(new Error('Failed to export image slice.'))
                            return
                        }
                        resolve(value)
                    }, 'image/png')
                })

                const url = URL.createObjectURL(blob)
                results.push({
                    id: index + 1,
                    url,
                    width: canvas.width,
                    height: canvas.height,
                })
            }

            setSourceName(file.name)
            setSlices(results)
        },
        []
    )

    const handleFiles = useCallback(
        async (files: FileList | null) => {
            if (!files || files.length === 0) {
                return
            }
            const file = files[0]
            if (!file.type.startsWith('image/')) {
                setErrorMessage('Please drop an image file (PNG, JPG, or WebP).')
                return
            }

            revokeUrls(slices.map((slice) => slice.url))
            if (sourceUrl) {
                URL.revokeObjectURL(sourceUrl)
            }

            const previewUrl = URL.createObjectURL(file)
            setSourceUrl(previewUrl)
            setErrorMessage(null)

            try {
                await createSlices(file, previewUrl)
            } catch (error) {
                setErrorMessage('Something went wrong while slicing. Try another image.')
            } finally {
                if (inputRef.current) {
                    inputRef.current.value = ''
                }
            }
        },
        [createSlices, revokeUrls, slices, sourceUrl]
    )

    const handleDrop = useCallback(
        async (event: React.DragEvent<HTMLDivElement>) => {
            event.preventDefault()
            setIsDragActive(false)
            await handleFiles(event.dataTransfer.files)
        },
        [handleFiles]
    )

    const handleDragOver = useCallback((event: React.DragEvent<HTMLDivElement>) => {
        event.preventDefault()
        setIsDragActive(true)
    }, [])

    const handleDragLeave = useCallback(() => {
        setIsDragActive(false)
    }, [])

    const handleKeyDown = useCallback((event: React.KeyboardEvent<HTMLDivElement>) => {
        if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault()
            inputRef.current?.click()
        }
    }, [])

    return (
        <main className="main-content">
            <section className="hero">
                <div className="hero-text">
                    <p className="eyebrow">Vertical Image Slicer</p>
                    <h1>Drop an image, grab {sliceCountLabel}.</h1>
                    <p className="subtitle">
                        Drag an image into the drop zone or click to browse. We slice it evenly from top to bottom and
                        hand you four downloadable PNGs, ready for posting on X / Twitter.
                    </p>
                    <div className="hero-actions">
                        <button
                            className="primary-button"
                            type="button"
                            onClick={() => inputRef.current?.click()}
                        >
                            Choose an image
                        </button>
                        <button className="ghost-button" type="button" onClick={clearAll} disabled={!sourceUrl}>
                            Clear & start over
                        </button>
                    </div>
                    {errorMessage ? <p className="error-message">{errorMessage}</p> : null}
                </div>
                <div
                    className={`drop-zone ${isDragActive ? 'is-active' : ''} ${sourceUrl ? 'has-image' : ''}`}
                    onDrop={handleDrop}
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    onClick={() => inputRef.current?.click()}
                    onKeyDown={handleKeyDown}
                    role="button"
                    tabIndex={0}
                >
                    <input
                        ref={inputRef}
                        className="file-input"
                        type="file"
                        accept="image/*"
                        onChange={(event) => void handleFiles(event.target.files)}
                    />
                    {sourceUrl ? (
                        <>
                            <img className="preview-image" src={sourceUrl} alt="Selected upload preview"/>
                            <div className="drop-zone-label">
                                <span>Drop another image to replace</span>
                                <strong>{sourceName ?? 'Image loaded'}</strong>
                            </div>
                        </>
                    ) : (
                        <div className="drop-zone-content">
                            <span className="drop-icon">⇣</span>
                            <p>Drag & drop your image</p>
                            <span>PNG, JPG, or WebP · up to any size</span>
                        </div>
                    )}
                </div>
            </section>

            {slices.length > 0 ? (
                <section className="results" ref={resultsRef}>
                    <div className="results-header">
                        <div>
                            <h2>Your slices</h2>
                            <p>Each slice is {Math.round(100 / SLICE_COUNT)}% of the original height.</p>
                        </div>
                        <button className="secondary-button" type="button" onClick={clearAll}>
                            Clear slices
                        </button>
                    </div>
                    <div className="slice-grid">
                        {slices.map((slice) => (
                            <article key={slice.id} className="slice-card">
                                <div className="slice-meta">
                                    <span>Slice {slice.id}</span>
                                    <span>
                                        {slice.width} × {slice.height}
                                    </span>
                                </div>
                                <img src={slice.url} alt={`Slice ${slice.id}`} />
                                <a
                                    className="download-button"
                                    href={slice.url}
                                    download={`${sourceName?.replace(/\.[^.]+$/, '') ?? 'slice'}-${slice.id}.png`}
                                >
                                    Download PNG
                                </a>
                            </article>
                        ))}
                    </div>
                </section>
            ) : null}
        </main>
    )
}

export default Home
