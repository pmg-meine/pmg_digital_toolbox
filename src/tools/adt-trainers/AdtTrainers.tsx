function Trainer({ file, title }: { file: string; title: string }) {
  const url = `${import.meta.env.BASE_URL}adt-trainers/${file}.html`;

  return (
    <div className="sim-content datatype-content">
      <p>
        <a href={url} target="_blank" rel="noopener noreferrer">
          Trainer in einem neuen Fenster öffnen ↗
        </a>
      </p>
      <div className="datatype-workspace">
        <iframe className="datatype-visualizer" src={url} title={title} loading="lazy" />
      </div>
    </div>
  );
}

export function StackTrainer() {
  return <Trainer file="stapel" title="Stack – der Stapel" />;
}

export function DynArrayTrainer() {
  return <Trainer file="dynarray" title="DynArray – die dynamische Reihung" />;
}

export function QueueTrainer() {
  return <Trainer file="queue" title="Queue – die Schlange" />;
}
