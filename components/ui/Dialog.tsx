import React, { useEffect, useState, useRef } from 'react';
import { X, AlertTriangle, AlertCircle, HelpCircle } from 'lucide-react';

export type DialogType = 'alert' | 'confirm' | 'prompt' | 'custom';

interface DialogProps {
    isOpen: boolean;
    onClose: () => void;
    title: string;
    message?: string;
    type?: DialogType;
    confirmLabel?: string;
    cancelLabel?: string;
    onConfirm?: (inputValue?: string) => void;
    defaultValue?: string;
    placeholder?: string;
    variant?: 'defaut' | 'danger';
    children?: React.ReactNode;
}

export function Dialog({
    isOpen,
    onClose,
    title,
    message,
    type = 'alert',
    confirmLabel = 'OK',
    cancelLabel = 'Cancel',
    onConfirm = () => { },
    defaultValue = '',
    placeholder = '',
    variant = 'defaut',
    children
}: DialogProps) {
    const [inputValue, setInputValue] = useState(defaultValue);
    const inputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        if (isOpen) {
            setInputValue(defaultValue);
            if (type === 'prompt') {
                setTimeout(() => inputRef.current?.focus(), 100);
            }
        }
    }, [isOpen, defaultValue, type]);

    if (!isOpen) return null;

    const handleConfirm = () => {
        onConfirm(type === 'prompt' ? inputValue : undefined);
        onClose();
    };

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-200">
            <div
                className="bg-background text-foreground border border-border shadow-2xl rounded-xl w-full max-w-sm p-6 transform scale-100 animate-in zoom-in-95 duration-200"
                role="dialog"
                aria-modal="true"
            >
                <div className="flex items-start justify-between mb-4">
                    <h3 className="text-lg font-semibold text-foreground flex items-center gap-2">
                        {variant === 'danger' && <AlertTriangle className="w-5 h-5 text-red-500" />}
                        {title}
                    </h3>
                    <button
                        onClick={onClose}
                        className="text-muted-foreground hover:text-foreground transition-colors"
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>

                {message && (
                    <p className="text-sm text-muted-foreground mb-4">
                        {message}
                    </p>
                )}

                {type === 'custom' ? (
                    children
                ) : (
                    <>
                        {type === 'prompt' && (
                            <div className="mb-6">
                                <input
                                    ref={inputRef}
                                    type="text"
                                    value={inputValue}
                                    onChange={(e) => setInputValue(e.target.value)}
                                    placeholder={placeholder}
                                    className="w-full px-3 py-2 bg-muted/50 border border-input rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 text-foreground"
                                    onKeyDown={(e) => e.key === 'Enter' && handleConfirm()}
                                />
                            </div>
                        )}

                        <div className="flex items-center justify-end gap-2 mt-2">
                            {type !== 'alert' && (
                                <button
                                    onClick={onClose}
                                    className="px-4 py-2 text-sm font-medium text-foreground/70 hover:bg-muted rounded-md transition-colors"
                                >
                                    {cancelLabel}
                                </button>
                            )}
                            <button
                                onClick={handleConfirm}
                                className={`px-4 py-2 text-sm font-medium text-white rounded-md transition-all shadow-sm ${variant === 'danger'
                                    ? 'bg-red-500 hover:bg-red-600'
                                    : 'bg-primary hover:bg-primary/90'
                                    }`}
                            >
                                {confirmLabel}
                            </button>
                        </div>
                    </>
                )}
            </div>
        </div>
    );
}
