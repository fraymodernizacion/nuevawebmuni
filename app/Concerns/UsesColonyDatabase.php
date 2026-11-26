<?php

namespace App\Concerns;

trait UsesColonyDatabase
{
    public function getConnectionName(): ?string
    {
        return config('colonies.connection') ?: parent::getConnectionName();
    }
}
