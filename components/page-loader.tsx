export function PageLoader() {
  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        backgroundColor: "#090B0E",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 9999,
      }}
    >
      <div
        style={{
          width: 48,
          height: 48,
          borderRadius: "50%",
          border: "3px solid #363B43",
          borderTopColor: "#FFFFFF",
          animation: "spin 0.8s linear infinite",
        }}
      />
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}
