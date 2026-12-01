interface StatusSwitchProps {
    label: string;
    description: string;
    checked: boolean;
    onChange: (checked: boolean) => void;
    error?: string;
    disabled?: boolean;
}

export default function StatusSwitch({
    label,
    description,
    checked,
    onChange,
    error,
    disabled = false,
}: StatusSwitchProps) {
    return (
        <div>
            <label className="master-status-control">
                <div>
                    <strong>{label}</strong>
                    <small>{description}</small>
                </div>

                <input
                    type="checkbox"
                    role="switch"
                    className="master-switch"
                    checked={checked}
                    disabled={disabled}
                    onChange={(event) => {
                        onChange(event.target.checked);
                    }}
                />
            </label>

            {error && (
                <small
                    className="master-error"
                    role="alert"
                >
                    {error}
                </small>
            )}
        </div>
    );
}